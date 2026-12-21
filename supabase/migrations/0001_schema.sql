-- Portal de Estudos – esquema inicial (etapa 1)
-- Rodar no Supabase: SQL Editor > New query > colar este arquivo > Run.
-- Todas as tabelas têm user_id e Row Level Security: cada usuário só enxerga os próprios dados.

-- ---------------------------------------------------------------------------
-- Concursos
-- ---------------------------------------------------------------------------
create table public.concursos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome        text not null,
  cargo       text,
  banca       text,
  data_prova  date,
  ativo       boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Disponibilidade semanal (minutos por dia da semana; 0 = domingo … 6 = sábado)
-- ---------------------------------------------------------------------------
create table public.disponibilidade (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dia_semana  smallint not null check (dia_semana between 0 and 6),
  minutos     integer not null default 0 check (minutos between 0 and 1440),
  primary key (user_id, dia_semana)
);

-- ---------------------------------------------------------------------------
-- Disciplinas e tópicos (roadmap)
-- ---------------------------------------------------------------------------
create table public.disciplinas (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  concurso_id  uuid not null references public.concursos (id) on delete cascade,
  nome         text not null,
  bloco        text not null check (bloco in ('basicos', 'especificos')),
  peso         numeric(4,2) not null default 1 check (peso > 0),
  ordem        integer not null default 0,
  created_at   timestamptz not null default now()
);
create index disciplinas_concurso_idx on public.disciplinas (concurso_id, ordem);

create table public.topicos (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  disciplina_id  uuid not null references public.disciplinas (id) on delete cascade,
  titulo         text not null,
  ordem          integer not null default 0,
  status         text not null default 'nao_iniciado'
                 check (status in ('nao_iniciado', 'em_estudo', 'estudado', 'em_revisao', 'dominado')),
  estudado_em    timestamptz,
  dominado_em    timestamptz,
  created_at     timestamptz not null default now()
);
create index topicos_disciplina_idx on public.topicos (disciplina_id, ordem);

-- ---------------------------------------------------------------------------
-- Revisões (R1 +1 dia, R2 +7, R3 +30; R3 extra +15 quando necessário)
-- ---------------------------------------------------------------------------
create table public.revisoes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  topico_id      uuid not null references public.topicos (id) on delete cascade,
  numero         smallint not null check (numero between 1 and 3),
  extra          boolean not null default false,
  agendada_para  date not null,
  feita_em       timestamptz,
  avaliacao      text check (avaliacao in ('nao_sei', 'parcial', 'domino')),
  created_at     timestamptz not null default now()
);
create index revisoes_pendentes_idx on public.revisoes (user_id, agendada_para) where feita_em is null;

-- ---------------------------------------------------------------------------
-- Sessões de estudo (cronômetro)
-- O tempo é sempre derivado dos timestamps (inicio, fim e pausas), nunca de um contador no navegador.
-- ---------------------------------------------------------------------------
create table public.sessoes (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  disciplina_id      uuid not null references public.disciplinas (id) on delete restrict,
  topico_id          uuid references public.topicos (id) on delete set null,
  atividade          text not null
                     check (atividade in ('teoria', 'questoes', 'revisao', 'lei_seca', 'discursiva', 'simulado')),
  revisao_id         uuid references public.revisoes (id) on delete set null,
  inicio             timestamptz not null default now(),
  fim                timestamptz,
  status             text not null default 'ativa' check (status in ('ativa', 'pausada', 'finalizada')),
  manual             boolean not null default false,
  segundos_brutos    integer check (segundos_brutos >= 0),
  segundos_liquidos  integer check (segundos_liquidos >= 0),
  created_at         timestamptz not null default now(),
  check (fim is null or fim >= inicio),
  check ((status = 'finalizada') = (fim is not null))
);
-- Trava: no máximo uma sessão em andamento (ativa ou pausada) por usuário.
create unique index sessoes_uma_em_andamento on public.sessoes (user_id) where status in ('ativa', 'pausada');
create index sessoes_inicio_idx on public.sessoes (user_id, inicio);

create table public.pausas (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sessao_id  uuid not null references public.sessoes (id) on delete cascade,
  inicio     timestamptz not null default now(),
  fim        timestamptz,
  check (fim is null or fim >= inicio)
);
-- No máximo uma pausa aberta por sessão.
create unique index pausas_uma_aberta on public.pausas (sessao_id) where fim is null;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['concursos', 'disponibilidade', 'disciplinas', 'topicos', 'revisoes', 'sessoes', 'pausas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_dono', t);
  end loop;
end $$;

-- Acesso pela Data API: só usuários logados (o RLS acima ainda filtra linha a linha).
-- Explícito porque o projeto pode ter "Grant API access to new tables automatically" desligado.
revoke all on public.concursos, public.disponibilidade, public.disciplinas, public.topicos,
              public.revisoes, public.sessoes, public.pausas from anon;
grant select, insert, update, delete on public.concursos, public.disponibilidade, public.disciplinas,
      public.topicos, public.revisoes, public.sessoes, public.pausas to authenticated;

-- ---------------------------------------------------------------------------
-- Disponibilidade padrão para cada novo usuário: seg–sex 2h, sáb/dom 3h
-- ---------------------------------------------------------------------------
create or replace function public.criar_disponibilidade_padrao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.disponibilidade (user_id, dia_semana, minutos)
  select new.id, d, case when d in (0, 6) then 180 else 120 end
  from generate_series(0, 6) as d
  on conflict do nothing;
  return new;
end;
$$;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_disponibilidade_padrao();

-- Usuários que já existiam antes desta migration também recebem a disponibilidade padrão.
insert into public.disponibilidade (user_id, dia_semana, minutos)
select u.id, d, case when d in (0, 6) then 180 else 120 end
from auth.users u cross join generate_series(0, 6) as d
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Views de relatório (respeitam o RLS de quem consulta: security_invoker)
-- O "dia" de uma sessão é o dia local (America/Sao_Paulo) do seu início.
-- ---------------------------------------------------------------------------
create view public.vw_sessoes_finalizadas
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
  s.manual
from public.sessoes s
join public.disciplinas d on d.id = s.disciplina_id
where s.status = 'finalizada';

create view public.vw_horas_por_dia
with (security_invoker = true) as
select
  user_id,
  dia,
  disciplina_id,
  disciplina,
  atividade,
  sum(segundos_liquidos) as segundos_liquidos,
  sum(segundos_brutos)   as segundos_brutos,
  count(*)               as sessoes
from public.vw_sessoes_finalizadas
group by user_id, dia, disciplina_id, disciplina, atividade;

revoke all on public.vw_sessoes_finalizadas, public.vw_horas_por_dia from anon;
grant select on public.vw_sessoes_finalizadas, public.vw_horas_por_dia to authenticated;
