-- Portal de Estudos – etapas 2 e 3: importação do roadmap e cronômetro
-- Rodar no Supabase: SQL Editor > New query > colar este arquivo > Run (depois da 0001).
--
-- Todas as funções são SECURITY INVOKER (padrão): rodam com as permissões de quem chama,
-- então o Row Level Security continua valendo. O tempo vem sempre do relógio do banco (now()),
-- nunca do navegador.

-- ---------------------------------------------------------------------------
-- Importação do roadmap (concurso + disciplinas + tópicos) numa única transação
-- ---------------------------------------------------------------------------
create or replace function public.importar_roadmap(dados jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_concurso uuid;
  v_disciplina uuid;
  d jsonb;
  d_ordem bigint;
  t text;
  t_ordem bigint;
begin
  if v_uid is null then
    raise exception 'Faça login para importar o roadmap.';
  end if;
  if coalesce(jsonb_typeof(dados -> 'concurso'), '') <> 'object'
     or coalesce(jsonb_typeof(dados -> 'disciplinas'), '') <> 'array'
     or jsonb_array_length(dados -> 'disciplinas') = 0 then
    raise exception 'JSON inválido: são esperados "concurso" (objeto) e "disciplinas" (lista não vazia).';
  end if;

  update public.concursos set ativo = false where user_id = v_uid and ativo;

  insert into public.concursos (user_id, nome, cargo, banca, data_prova, ativo)
  values (
    v_uid,
    coalesce(nullif(dados #>> '{concurso,nome}', ''), 'Concurso'),
    dados #>> '{concurso,cargo}',
    dados #>> '{concurso,banca}',
    nullif(dados #>> '{concurso,data_prova}', '')::date,
    true
  )
  returning id into v_concurso;

  for d, d_ordem in select * from jsonb_array_elements(dados -> 'disciplinas') with ordinality loop
    if coalesce(d ->> 'nome', '') = '' or (d ->> 'bloco') not in ('basicos', 'especificos') then
      raise exception 'Disciplina % inválida: precisa de "nome" e de "bloco" (basicos ou especificos).', d_ordem;
    end if;

    insert into public.disciplinas (user_id, concurso_id, nome, bloco, peso, ordem)
    values (v_uid, v_concurso, d ->> 'nome', d ->> 'bloco', coalesce((d ->> 'peso')::numeric, 1), d_ordem)
    returning id into v_disciplina;

    if jsonb_typeof(d -> 'topicos') = 'array' then
      for t, t_ordem in select * from jsonb_array_elements_text(d -> 'topicos') with ordinality loop
        insert into public.topicos (user_id, disciplina_id, titulo, ordem)
        values (v_uid, v_disciplina, t, t_ordem);
      end loop;
    end if;
  end loop;

  return v_concurso;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cronômetro
-- ---------------------------------------------------------------------------

-- Sessão em andamento (ativa ou pausada) do usuário, ou null.
create or replace function public._sessao_em_andamento()
returns public.sessoes
language sql
stable
set search_path = ''
as $$
  select s.* from public.sessoes s
  where s.user_id = auth.uid() and s.status in ('ativa', 'pausada')
  limit 1;
$$;

-- Estado completo do cronômetro + relógio do servidor, para o navegador só exibir.
create or replace function public.sessao_atual()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'agora', now(),
    'sessao', (
      select jsonb_build_object(
        'id', s.id,
        'disciplina_id', s.disciplina_id,
        'disciplina', d.nome,
        'topico_id', s.topico_id,
        'topico', t.titulo,
        'atividade', s.atividade,
        'status', s.status,
        'inicio', s.inicio,
        'segundos_pausados', coalesce((
          select floor(sum(extract(epoch from (p.fim - p.inicio))))::int
          from public.pausas p where p.sessao_id = s.id and p.fim is not null
        ), 0),
        'pausa_aberta_desde', (
          select p.inicio from public.pausas p where p.sessao_id = s.id and p.fim is null
        )
      )
      from public.sessoes s
      join public.disciplinas d on d.id = s.disciplina_id
      left join public.topicos t on t.id = s.topico_id
      where s.user_id = auth.uid() and s.status in ('ativa', 'pausada')
      limit 1
    )
  );
$$;

create or replace function public.iniciar_sessao(p_disciplina uuid, p_atividade text, p_topico uuid default null)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Faça login para usar o cronômetro.';
  end if;
  if (public._sessao_em_andamento()).id is not null then
    raise exception 'Já existe uma sessão em andamento. Finalize-a antes de iniciar outra.';
  end if;
  if not exists (select 1 from public.disciplinas where id = p_disciplina and user_id = auth.uid()) then
    raise exception 'Disciplina não encontrada.';
  end if;
  if p_topico is not null and not exists (
    select 1 from public.topicos where id = p_topico and disciplina_id = p_disciplina and user_id = auth.uid()
  ) then
    raise exception 'O tópico não pertence a essa disciplina.';
  end if;

  insert into public.sessoes (user_id, disciplina_id, topico_id, atividade, inicio, status)
  values (auth.uid(), p_disciplina, p_topico, p_atividade, now(), 'ativa')
  returning id into v_id;

  -- Primeiro contato com o tópico: ele passa a "em estudo".
  if p_topico is not null then
    update public.topicos set status = 'em_estudo'
    where id = p_topico and status = 'nao_iniciado';
  end if;

  return v_id;
end;
$$;

create or replace function public.pausar_sessao()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v public.sessoes := public._sessao_em_andamento();
begin
  if v.id is null or v.status <> 'ativa' then
    raise exception 'Não há sessão rodando para pausar.';
  end if;
  insert into public.pausas (user_id, sessao_id, inicio) values (auth.uid(), v.id, now());
  update public.sessoes set status = 'pausada' where id = v.id;
end;
$$;

create or replace function public.retomar_sessao()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v public.sessoes := public._sessao_em_andamento();
begin
  if v.id is null or v.status <> 'pausada' then
    raise exception 'Não há sessão pausada para retomar.';
  end if;
  update public.pausas set fim = now() where sessao_id = v.id and fim is null;
  update public.sessoes set status = 'ativa' where id = v.id;
end;
$$;

-- Recalcula bruto e líquido de uma sessão finalizada a partir dos horários.
-- Usada ao finalizar e, na etapa 4, ao editar uma sessão.
create or replace function public.recalcular_tempos(p_sessao uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_inicio timestamptz;
  v_fim timestamptz;
  v_brutos int;
  v_pausados int;
begin
  select inicio, fim into v_inicio, v_fim from public.sessoes where id = p_sessao;
  if v_fim is null then
    return;
  end if;
  v_brutos := floor(extract(epoch from (v_fim - v_inicio)))::int;
  -- Pausas recortadas ao intervalo da sessão, para nunca descontar além do bruto.
  select coalesce(floor(sum(extract(epoch from (
           least(coalesce(p.fim, v_fim), v_fim) - greatest(p.inicio, v_inicio)
         )))), 0)::int
    into v_pausados
    from public.pausas p
   where p.sessao_id = p_sessao and least(coalesce(p.fim, v_fim), v_fim) > greatest(p.inicio, v_inicio);

  update public.sessoes
     set segundos_brutos = v_brutos,
         segundos_liquidos = greatest(v_brutos - v_pausados, 0)
   where id = p_sessao;
end;
$$;

create or replace function public.finalizar_sessao()
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v public.sessoes := public._sessao_em_andamento();
  r record;
begin
  if v.id is null then
    raise exception 'Não há sessão em andamento.';
  end if;
  update public.pausas set fim = now() where sessao_id = v.id and fim is null;
  update public.sessoes set fim = now(), status = 'finalizada' where id = v.id;
  perform public.recalcular_tempos(v.id);

  select id, topico_id, segundos_brutos, segundos_liquidos into r from public.sessoes where id = v.id;
  return jsonb_build_object(
    'id', r.id,
    'topico_id', r.topico_id,
    'segundos_brutos', r.segundos_brutos,
    'segundos_liquidos', r.segundos_liquidos
  );
end;
$$;

-- Finaliza a sessão atual e inicia outra na mesma transação (sem buraco nem sobreposição).
create or replace function public.trocar_sessao(p_disciplina uuid, p_atividade text, p_topico uuid default null)
returns uuid
language plpgsql
set search_path = ''
as $$
begin
  perform public.finalizar_sessao();
  return public.iniciar_sessao(p_disciplina, p_atividade, p_topico);
end;
$$;

-- Só usuários logados executam as funções.
revoke execute on function
  public.importar_roadmap(jsonb),
  public._sessao_em_andamento(),
  public.sessao_atual(),
  public.iniciar_sessao(uuid, text, uuid),
  public.pausar_sessao(),
  public.retomar_sessao(),
  public.recalcular_tempos(uuid),
  public.finalizar_sessao(),
  public.trocar_sessao(uuid, text, uuid)
from public, anon;

grant execute on function
  public.importar_roadmap(jsonb),
  public._sessao_em_andamento(),
  public.sessao_atual(),
  public.iniciar_sessao(uuid, text, uuid),
  public.pausar_sessao(),
  public.retomar_sessao(),
  public.recalcular_tempos(uuid),
  public.finalizar_sessao(),
  public.trocar_sessao(uuid, text, uuid)
to authenticated;
