# Portal de Estudos

Controle pessoal de estudos para concursos: cronômetro por matéria, horas líquidas e brutas, roadmap do edital e revisões.
A especificação completa está em `docs/SPEC.md`, e o roadmap do concurso ANPD 2026 (Cargo 1) em `docs/roadmap-anpd-cargo1.json`.

Stack: Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres + Auth + RLS).

## Status

- [x] **Etapa 1:** projeto, esquema do banco, login e navegação
- [x] **Etapa 2:** configurações (disponibilidade, data da prova, pesos) e importação do roadmap
- [x] **Etapa 3:** cronômetro (iniciar, pausar, retomar, finalizar, trocar matéria)
- [ ] Etapa 4: histórico
- [ ] Etapa 5: tela "Hoje"
- [ ] Etapa 6: roadmap e revisões
- [ ] Etapa 7: relatórios
- [ ] Etapa 8: sugestão do dia

## Como rodar (primeira vez)

Requisitos: Node.js 20 ou mais recente e uma conta gratuita no Supabase.

1. **Crie o projeto no Supabase** (supabase.com > New project). Região sugerida: São Paulo (`sa-east-1`).
2. **Aplique o banco:** no painel do Supabase, abra *SQL Editor > New query*, cole o conteúdo de cada arquivo de `supabase/migrations/`, **na ordem** (0001, 0002, …), e clique em *Run* para cada um.
3. **Feche o cadastro público:** em *Authentication > Sign In / Providers*, desative *Allow new users to sign up*. O portal é só seu.
4. **Crie o seu usuário:** em *Authentication > Users > Add user > Create new user*, informe seu e-mail e uma senha e marque *Auto Confirm User*.
5. **Configure as chaves:** copie `.env.local.example` para `.env.local` e preencha com a *Project URL* e a *Publishable key* (em *Project Settings > API Keys*). Nunca coloque a *secret key* (ou *service_role*) aqui.
6. **Instale e rode:**
   ```bash
   npm install
   npm run dev
   ```
   Abra http://localhost:3000 e entre com o usuário criado no passo 4.

## Estrutura

```
src/
  proxy.ts                  # protege as rotas (no Next 16, "middleware" virou "proxy")
  lib/supabase/             # clientes do Supabase (navegador, servidor e proxy)
  lib/datas.ts              # datas sempre no fuso America/Sao_Paulo
  app/login/                # tela e ações de login/logout
  app/(app)/                # telas autenticadas: Hoje, Roadmap, Relatórios, Histórico, Configurações
supabase/migrations/        # SQL do banco (tabelas, RLS, trava de sessão única, views)
docs/                       # especificação e roadmap do edital
```

## Regras já garantidas pelo banco

- Cada tabela tem Row Level Security: o usuário só lê e grava os próprios dados.
- No máximo uma sessão de estudo em andamento (ativa ou pausada) por usuário, e uma pausa aberta por sessão.
- Uma sessão só pode ser `finalizada` se tiver horário de fim, e o fim nunca pode ser anterior ao início.
- Todo usuário novo recebe a disponibilidade padrão: 2h de segunda a sexta e 3h no sábado e no domingo.
- As views de relatório (`vw_sessoes_finalizadas` e `vw_horas_por_dia`) respeitam o RLS e agrupam por dia no horário de Brasília.
- O cronômetro usa só o relógio do banco: as funções `iniciar_sessao`, `pausar_sessao`, `retomar_sessao`, `finalizar_sessao` e `trocar_sessao` gravam os horários, e o navegador apenas exibe a conta. Recarregar ou fechar a aba não perde nada.
- `importar_roadmap(jsonb)` cria concurso, disciplinas e tópicos numa única transação: ou entra tudo, ou nada.
