-- Portal de Estudos – etapas 4 a 8: histórico, revisões, sugestão do dia e relatórios
-- Rodar no Supabase: SQL Editor > New query > colar este arquivo > Run (depois da 0002).
-- Pode ser executada mais de uma vez sem problema. Não apaga nem altera sessões já registradas.
--
-- Como na 0002, as funções rodam com as permissões de quem chama: o RLS continua valendo.

begin;

-- ---------------------------------------------------------------------------
-- Colunas e índices
-- ---------------------------------------------------------------------------
alter table public.sessoes
  add column if not exists horario_informado boolean not null default true, -- false: lançada só com data e duração
  add column if not exists editada_em timestamptz;                          -- tempos corrigidos à mão

create index if not exists sessoes_topico_idx on public.sessoes (topico_id);
create index if not exists revisoes_topico_idx on public.revisoes (topico_id);
create unique index if not exists concursos_um_ativo on public.concursos (user_id) where ativo;

-- ---------------------------------------------------------------------------
-- Apoio
-- ---------------------------------------------------------------------------

-- O app compara este número com o que ele espera e avisa quando falta rodar uma migration.
create or replace function public.versao_esquema()
returns integer language sql immutable set search_path = '' as $$ select 3 $$;

create or replace function public._hoje()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create or replace function public._validar_escolha(p_disciplina uuid, p_topico uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not exists (select 1 from public.disciplinas where id = p_disciplina and user_id = auth.uid()) then
    raise exception 'Disciplina não encontrada.';
  end if;
  if p_topico is not null and not exists (
    select 1 from public.topicos where id = p_topico and disciplina_id = p_disciplina and user_id = auth.uid()
  ) then
    raise exception 'O tópico não pertence a essa disciplina.';
  end if;
end;
$$;

-- "Em estudo" significa ter ao menos uma sessão. Os status seguintes só mudam pelo ciclo de revisões.
create or replace function public._sincronizar_topico(p_topico uuid)
returns void
language sql
set search_path = ''
as $$
  update public.topicos t
     set status = case when s.existe then 'em_estudo' else 'nao_iniciado' end
    from (select exists (select 1 from public.sessoes where topico_id = p_topico) as existe) s
   where t.id = p_topico
     and t.status in ('nao_iniciado', 'em_estudo')
     and t.status <> case when s.existe then 'em_estudo' else 'nao_iniciado' end;
$$;

-- Revisão do tópico que uma sessão feita em p_dia cumpre: a próxima pendente, se já estiver vencida.
create or replace function public._revisao_devida(p_topico uuid, p_dia date)
returns uuid
language sql
stable
set search_path = ''
as $$
  select id
    from (
      select id, agendada_para from public.revisoes
       where topico_id = p_topico and feita_em is null
       order by agendada_para, numero
       limit 1
    ) proxima
   where agendada_para <= p_dia;
$$;

create or replace function public._agendar_ciclo(p_topico uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.revisoes (user_id, topico_id, numero, agendada_para)
  values (auth.uid(), p_topico, 1, public._hoje() + 1),
         (auth.uid(), p_topico, 2, public._hoje() + 7),
         (auth.uid(), p_topico, 3, public._hoje() + 30);
$$;

-- ---------------------------------------------------------------------------
-- Concurso ativo
-- ---------------------------------------------------------------------------
create or replace function public.ativar_concurso(p_concurso uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.concursos where id = p_concurso and user_id = auth.uid()) then
    raise exception 'Concurso não encontrado.';
  end if;
  update public.concursos set ativo = false where user_id = auth.uid() and ativo and id <> p_concurso;
  update public.concursos set ativo = true where id = p_concurso and not ativo;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cronômetro: vínculo com a revisão e retorno com o que perguntar ao finalizar
-- ---------------------------------------------------------------------------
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
  perform public._validar_escolha(p_disciplina, p_topico);

  insert into public.sessoes (user_id, disciplina_id, topico_id, atividade, revisao_id, inicio, status)
  values (
    auth.uid(), p_disciplina, p_topico, p_atividade,
    case when p_atividade = 'revisao' then public._revisao_devida(p_topico, public._hoje()) end,
    now(), 'ativa'
  )
  returning id into v_id;

  perform public._sincronizar_topico(p_topico);
  return v_id;
end;
$$;

create or replace function public.finalizar_sessao()
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v public.sessoes := public._sessao_em_andamento();
begin
  if v.id is null then
    raise exception 'Não há sessão em andamento.';
  end if;
  update public.pausas set fim = now() where sessao_id = v.id and fim is null;
  update public.sessoes set fim = now(), status = 'finalizada' where id = v.id;
  perform public.recalcular_tempos(v.id);

  return (
    select jsonb_build_object(
      'id', s.id,
      'atividade', s.atividade,
      'segundos_brutos', s.segundos_brutos,
      'segundos_liquidos', s.segundos_liquidos,
      'topico_id', t.id,
      'topico', t.titulo,
      'topico_status', t.status,
      'tem_teoria', t.id is not null and exists (
        select 1 from public.sessoes x where x.topico_id = t.id and x.status = 'finalizada'
           and x.atividade in ('teoria', 'lei_seca')),
      'tem_questoes', t.id is not null and exists (
        select 1 from public.sessoes x where x.topico_id = t.id and x.status = 'finalizada'
           and x.atividade = 'questoes'),
      'revisao_id', (select r.id from public.revisoes r where r.id = s.revisao_id and r.feita_em is null)
    )
    from public.sessoes s
    left join public.topicos t on t.id = s.topico_id
    where s.id = v.id
  );
end;
$$;

-- O retorno mudou de uuid para jsonb (o resumo da sessão encerrada), por isso o drop.
drop function if exists public.trocar_sessao(uuid, text, uuid);
create function public.trocar_sessao(p_disciplina uuid, p_atividade text, p_topico uuid default null)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_anterior jsonb;
begin
  v_anterior := public.finalizar_sessao();
  perform public.iniciar_sessao(p_disciplina, p_atividade, p_topico);
  return v_anterior;
end;
$$;

-- ---------------------------------------------------------------------------
-- Histórico: lançar, editar e excluir
-- ---------------------------------------------------------------------------

-- p_id nulo cria uma sessão manual; preenchido, edita uma sessão finalizada.
-- O tempo continua derivado dos horários: fim = início + líquido + pausas, e as pausas de uma
-- sessão com tempos editados viram uma só, no final. Mudar só a matéria não mexe nos horários.
create or replace function public.salvar_sessao(
  p_id uuid,
  p_disciplina uuid,
  p_atividade text,
  p_topico uuid,
  p_data date,
  p_hora time,
  p_segundos_liquidos integer,
  p_segundos_pausados integer default 0
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  a public.sessoes;
  v_id uuid := p_id;
  v_pausados integer := coalesce(p_segundos_pausados, 0);
  v_inicio timestamptz;
  v_fim timestamptz;
  v_revisao uuid;
begin
  if auth.uid() is null then
    raise exception 'Faça login para salvar a sessão.';
  end if;
  perform public._validar_escolha(p_disciplina, p_topico);
  if p_data is null or p_data > public._hoje() then
    raise exception 'Informe uma data que não esteja no futuro.';
  end if;
  if coalesce(p_segundos_liquidos, 0) <= 0 then
    raise exception 'Informe uma duração maior que zero.';
  end if;
  if v_pausados < 0 then
    raise exception 'O tempo em pausa não pode ser negativo.';
  end if;
  if p_segundos_liquidos + v_pausados > 86400 then
    raise exception 'Uma sessão não pode passar de 24 horas.';
  end if;

  if p_id is not null then
    select * into a from public.sessoes
     where id = p_id and user_id = auth.uid() and status = 'finalizada' for update;
    if a.id is null then
      raise exception 'Sessão não encontrada ou ainda em andamento.';
    end if;
  end if;

  v_inicio := (p_data + coalesce(p_hora, time '00:00')) at time zone 'America/Sao_Paulo';
  -- O formulário só tem minutos: se o minuto não mudou, preserva os segundos originais.
  if a.id is not null and a.horario_informado = (p_hora is not null)
     and date_trunc('minute', a.inicio) = date_trunc('minute', v_inicio) then
    v_inicio := a.inicio;
  end if;
  v_fim := v_inicio + make_interval(secs => p_segundos_liquidos + v_pausados);
  if p_hora is not null and v_fim > now() + interval '1 minute' then
    raise exception 'Com esse horário e essa duração, a sessão terminaria no futuro.';
  end if;

  -- Revisão: mantém o vínculo se o tópico é o mesmo; senão procura a que estava devida naquele dia.
  if p_atividade = 'revisao' and p_topico is not null then
    if a.revisao_id is not null and a.topico_id = p_topico then
      v_revisao := a.revisao_id;
    else
      v_revisao := public._revisao_devida(p_topico, p_data);
    end if;
  end if;

  if a.id is null then
    insert into public.sessoes (user_id, disciplina_id, topico_id, atividade, revisao_id, inicio, fim,
                                status, manual, horario_informado)
    values (auth.uid(), p_disciplina, p_topico, p_atividade, v_revisao, v_inicio, v_fim,
            'finalizada', true, p_hora is not null)
    returning id into v_id;
  else
    update public.sessoes
       set disciplina_id = p_disciplina, topico_id = p_topico, atividade = p_atividade, revisao_id = v_revisao
     where id = v_id;
  end if;

  if a.id is null
     or v_inicio <> a.inicio
     or p_segundos_liquidos <> a.segundos_liquidos
     or v_pausados <> a.segundos_brutos - a.segundos_liquidos
     or a.horario_informado <> (p_hora is not null) then
    delete from public.pausas where sessao_id = v_id;
    if v_pausados > 0 then
      insert into public.pausas (user_id, sessao_id, inicio, fim)
      values (auth.uid(), v_id, v_fim - make_interval(secs => v_pausados), v_fim);
    end if;
    update public.sessoes
       set inicio = v_inicio, fim = v_fim, horario_informado = p_hora is not null,
           editada_em = case when a.id is null then null else now() end
     where id = v_id;
    perform public.recalcular_tempos(v_id);
  end if;

  perform public._sincronizar_topico(p_topico);
  if a.topico_id is distinct from p_topico then
    perform public._sincronizar_topico(a.topico_id);
  end if;
  return v_id;
end;
$$;

create or replace function public.excluir_sessao(p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_topico uuid;
begin
  delete from public.sessoes
   where id = p_id and user_id = auth.uid() and status = 'finalizada'
  returning topico_id into v_topico;
  if not found then
    raise exception 'Sessão não encontrada ou ainda em andamento.';
  end if;
  perform public._sincronizar_topico(v_topico);
end;
$$;

-- ---------------------------------------------------------------------------
-- Ciclo de revisões
-- ---------------------------------------------------------------------------
create or replace function public.concluir_topico(p_topico uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_teoria boolean;
  v_questoes boolean;
begin
  select status into v_status from public.topicos where id = p_topico and user_id = auth.uid() for update;
  if v_status is null then
    raise exception 'Tópico não encontrado.';
  end if;
  if v_status not in ('nao_iniciado', 'em_estudo') then
    raise exception 'Este tópico já foi concluído.';
  end if;

  select coalesce(bool_or(atividade in ('teoria', 'lei_seca')), false),
         coalesce(bool_or(atividade = 'questoes'), false)
    into v_teoria, v_questoes
    from public.sessoes where topico_id = p_topico and status = 'finalizada';
  if not v_teoria then
    raise exception 'Falta uma sessão de teoria ou de lei seca neste tópico.';
  end if;
  if not v_questoes then
    raise exception 'Falta uma sessão de questões neste tópico.';
  end if;

  update public.topicos set status = 'estudado', estudado_em = now(), dominado_em = null where id = p_topico;
  perform public._agendar_ciclo(p_topico);
end;
$$;

-- Desfaz a conclusão: cancela as revisões pendentes e volta para "em estudo". As já feitas ficam guardadas.
create or replace function public.reabrir_topico(p_topico uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.topicos set status = 'em_estudo', estudado_em = null, dominado_em = null
   where id = p_topico and user_id = auth.uid() and status in ('estudado', 'em_revisao', 'dominado');
  if not found then
    raise exception 'Este tópico não está concluído.';
  end if;
  delete from public.revisoes where topico_id = p_topico and feita_em is null;
  perform public._sincronizar_topico(p_topico);
end;
$$;

create or replace function public.avaliar_revisao(p_revisao uuid, p_avaliacao text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  r public.revisoes;
  v_dominios int;
  v_status text := 'em_revisao';
begin
  if p_avaliacao is null or p_avaliacao not in ('nao_sei', 'parcial', 'domino') then
    raise exception 'Avaliação inválida.';
  end if;
  select * into r from public.revisoes where id = p_revisao and user_id = auth.uid() for update;
  if r.id is null then
    raise exception 'Revisão não encontrada.';
  end if;
  if r.feita_em is not null then
    raise exception 'Esta revisão já foi avaliada.';
  end if;
  if not exists (select 1 from public.sessoes where revisao_id = r.id and status = 'finalizada') then
    raise exception 'Registre o tempo da revisão antes de avaliar.';
  end if;

  update public.revisoes set feita_em = clock_timestamp(), avaliacao = p_avaliacao where id = r.id;

  if p_avaliacao = 'nao_sei' then
    -- Recomeça o ciclo.
    delete from public.revisoes where topico_id = r.topico_id and feita_em is null;
    perform public._agendar_ciclo(r.topico_id);
  elsif r.numero < 3 then
    -- Revisão feita com atraso empurra as próximas, para manter os intervalos (R1→R2: 6 dias; R2→R3: 23).
    update public.revisoes p
       set agendada_para = greatest(
             p.agendada_para,
             public._hoje() + case when r.numero = 1 and p.numero = 2 then 6
                                   when r.numero = 1 and p.numero = 3 then 29
                                   else 23 end)
     where p.topico_id = r.topico_id and p.feita_em is null and p.numero > r.numero;
  else
    select count(*) filter (where avaliacao = 'domino') into v_dominios
      from (select avaliacao from public.revisoes
             where topico_id = r.topico_id and feita_em is not null
             order by feita_em desc limit 2) ultimas;
    if v_dominios = 2 then
      v_status := 'dominado';
    else
      insert into public.revisoes (user_id, topico_id, numero, extra, agendada_para)
      values (auth.uid(), r.topico_id, 3, true, public._hoje() + 15);
    end if;
  end if;

  update public.topicos
     set status = v_status, dominado_em = case when v_status = 'dominado' then now() end
   where id = r.topico_id;

  return jsonb_build_object(
    'status', v_status,
    'proxima', (select min(agendada_para) from public.revisoes where topico_id = r.topico_id and feita_em is null)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Leitura: views
-- ---------------------------------------------------------------------------
create or replace view public.vw_sessoes_finalizadas
with (security_invoker = true) as
select
  s.id,
  s.user_id,
  s.disciplina_id,
  d.nome as disciplina,
  s.topico_id,
  s.atividade,
  s.inicio,
  s.fim,
  (s.inicio at time zone 'America/Sao_Paulo')::date as dia,
  s.segundos_brutos,
  s.segundos_liquidos,
  s.manual,
  d.concurso_id,
  t.titulo as topico,
  s.horario_informado,
  s.editada_em
from public.sessoes s
join public.disciplinas d on d.id = s.disciplina_id
left join public.topicos t on t.id = s.topico_id
where s.status = 'finalizada';

create or replace view public.vw_topicos
with (security_invoker = true) as
select
  t.id,
  t.user_id,
  t.disciplina_id,
  d.concurso_id,
  t.titulo,
  t.ordem,
  t.status,
  t.estudado_em,
  t.dominado_em,
  coalesce(h.segundos_liquidos, 0)::int as segundos_liquidos,
  coalesce(h.tem_teoria, false) as tem_teoria,
  coalesce(h.tem_questoes, false) as tem_questoes,
  r.agendada_para as proxima_revisao
from public.topicos t
join public.disciplinas d on d.id = t.disciplina_id
left join (
  select topico_id,
         sum(segundos_liquidos) as segundos_liquidos,
         bool_or(atividade in ('teoria', 'lei_seca')) as tem_teoria,
         bool_or(atividade = 'questoes') as tem_questoes
    from public.sessoes
   where status = 'finalizada' and topico_id is not null
   group by topico_id
) h on h.topico_id = t.id
left join lateral (
  select agendada_para from public.revisoes
   where topico_id = t.id and feita_em is null
   order by agendada_para, numero limit 1
) r on true;

-- Só a próxima revisão pendente de cada tópico.
create or replace view public.vw_proximas_revisoes
with (security_invoker = true) as
select distinct on (r.topico_id)
  r.id,
  r.user_id,
  d.concurso_id,
  r.topico_id,
  t.titulo as topico,
  t.disciplina_id,
  d.nome as disciplina,
  r.numero,
  r.extra,
  r.agendada_para,
  exists (select 1 from public.sessoes s where s.revisao_id = r.id and s.status = 'finalizada') as falta_avaliar
from public.revisoes r
join public.topicos t on t.id = r.topico_id
join public.disciplinas d on d.id = t.disciplina_id
where r.feita_em is null
order by r.topico_id, r.agendada_para, r.numero;

-- ---------------------------------------------------------------------------
-- Leitura: somas do concurso ativo (agregadas no banco, sem o limite de linhas da API)
-- ---------------------------------------------------------------------------

-- Hoje, semana (a partir de segunda) e mês, em segundos líquidos.
create or replace function public.resumo_horas()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'hoje', coalesce(sum(segundos_liquidos) filter (where dia = public._hoje()), 0),
    'semana', coalesce(sum(segundos_liquidos) filter (where dia >= date_trunc('week', public._hoje())::date), 0),
    'mes', coalesce(sum(segundos_liquidos) filter (where dia >= date_trunc('month', public._hoje())::date), 0)
  )
  from public.vw_sessoes_finalizadas v
  join public.concursos c on c.id = v.concurso_id and c.ativo;
$$;

-- Base da sugestão do dia. Revisões contam no total, mas não como "estudou a disciplina ontem/hoje".
create or replace function public.tempo_por_disciplina()
returns table (disciplina_id uuid, segundos_total integer, segundos_hoje integer, estudou_ontem boolean)
language sql
stable
set search_path = ''
as $$
  select d.id,
         coalesce(sum(s.segundos_liquidos), 0)::int,
         coalesce(sum(s.segundos_liquidos) filter (where s.dia = public._hoje() and s.atividade <> 'revisao'), 0)::int,
         coalesce(bool_or(s.dia = public._hoje() - 1 and s.atividade <> 'revisao'), false)
    from public.disciplinas d
    join public.concursos c on c.id = d.concurso_id and c.ativo
    left join public.vw_sessoes_finalizadas s on s.disciplina_id = d.id
   group by d.id;
$$;

create or replace function public.relatorio_horas(
  p_inicio date,
  p_fim date,
  p_disciplina uuid default null,
  p_atividade text default null
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with base as (
    select v.* from public.vw_sessoes_finalizadas v
      join public.concursos c on c.id = v.concurso_id and c.ativo
     where v.dia between p_inicio and p_fim
       and (p_disciplina is null or v.disciplina_id = p_disciplina)
       and (p_atividade is null or v.atividade = p_atividade)
  )
  select jsonb_build_object(
    'sessoes', (select count(*) from base),
    'liquidos', (select coalesce(sum(segundos_liquidos), 0) from base),
    'brutos', (select coalesce(sum(segundos_brutos), 0) from base),
    'por_dia', coalesce((select jsonb_agg(x order by x.dia) from (
      select dia, sum(segundos_liquidos) as liquidos, sum(segundos_brutos) as brutos from base group by dia) x), '[]'),
    'por_disciplina', coalesce((select jsonb_agg(x) from (
      select disciplina_id, sum(segundos_liquidos) as liquidos, sum(segundos_brutos) as brutos
        from base group by disciplina_id) x), '[]'),
    'por_atividade', coalesce((select jsonb_agg(x) from (
      select atividade, sum(segundos_liquidos) as liquidos, sum(segundos_brutos) as brutos
        from base group by atividade) x), '[]')
  );
$$;

-- ---------------------------------------------------------------------------
-- Permissões: só usuários logados
-- ---------------------------------------------------------------------------
revoke all on public.vw_sessoes_finalizadas, public.vw_topicos, public.vw_proximas_revisoes from anon;
grant select on public.vw_sessoes_finalizadas, public.vw_topicos, public.vw_proximas_revisoes to authenticated;

revoke execute on function
  public.versao_esquema(), public._hoje(), public._validar_escolha(uuid, uuid),
  public._sincronizar_topico(uuid), public._revisao_devida(uuid, date), public._agendar_ciclo(uuid),
  public.ativar_concurso(uuid), public.trocar_sessao(uuid, text, uuid),
  public.salvar_sessao(uuid, uuid, text, uuid, date, time, integer, integer), public.excluir_sessao(uuid),
  public.concluir_topico(uuid), public.reabrir_topico(uuid), public.avaliar_revisao(uuid, text),
  public.resumo_horas(), public.tempo_por_disciplina(), public.relatorio_horas(date, date, uuid, text)
from public, anon;

grant execute on function
  public.versao_esquema(), public._hoje(), public._validar_escolha(uuid, uuid),
  public._sincronizar_topico(uuid), public._revisao_devida(uuid, date), public._agendar_ciclo(uuid),
  public.ativar_concurso(uuid), public.trocar_sessao(uuid, text, uuid),
  public.salvar_sessao(uuid, uuid, text, uuid, date, time, integer, integer), public.excluir_sessao(uuid),
  public.concluir_topico(uuid), public.reabrir_topico(uuid), public.avaliar_revisao(uuid, text),
  public.resumo_horas(), public.tempo_por_disciplina(), public.relatorio_horas(date, date, uuid, text)
to authenticated;

commit;

-- Faz a API do Supabase enxergar as funções novas na hora.
notify pgrst, 'reload schema';
