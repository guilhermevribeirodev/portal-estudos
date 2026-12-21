# Portal de Estudos – Especificação da v1

Objetivo da v1: **controle dos estudos**. O portal mede as horas estudadas (totais e por matéria) e acompanha o progresso do roadmap das matérias. Ele é usado só no computador.

Concurso inicial: **ANPD 2026 – Cargo 1 (Dados e Regulação)** · Cebraspe · prova em 18/04/2027.

---

## 1. Escopo

### Dentro da v1
- Cadastro de concursos, disciplinas e tópicos (roadmap), com importação por JSON
- Disponibilidade semanal editável e meta diária
- Cronômetro com matéria selecionada, pausa e retomada, que guarda o tempo líquido e o bruto
- Histórico de sessões, com edição e lançamento manual
- Status dos tópicos (não iniciado, em estudo, estudado, em revisão, dominado)
- Revisões automáticas em 1, 7 e 30 dias
- Tela "Hoje", relatórios e dashboard

### Fora da v1 (vai para a v2)
- Registro de questões e de discursivas (feito em outro site)
- Gestão de materiais
- Claude API, NotebookLM/Gemini Notebook e qualquer outra integração
- Versão para celular e responsividade

---

## 2. Regras de negócio

### 2.1 Disponibilidade e meta
- Há uma disponibilidade editável para cada dia da semana. O padrão é **segunda a sexta 2h, sábado 3h e domingo 3h**, o que dá 16h por semana.
- A meta diária é igual à disponibilidade do dia.
- O percentual da meta é calculado assim: tempo líquido do dia ÷ meta do dia.

### 2.2 Cronômetro (o coração do sistema)
- Só pode haver **uma sessão ativa** por vez, garantido por uma regra no banco.
- Para iniciar uma sessão, é **obrigatório escolher a disciplina e o tipo de atividade** (ver 2.6). O tópico é opcional e serve para avançar o roadmap.
- O sistema grava o horário de início, o de cada pausa, o de cada retomada e o de fim. O tempo **nunca** é contado por um contador no navegador; ele é sempre recalculado a partir desses registros.
  - Por isso, fechar a aba, recarregar a página ou reiniciar o computador não perde nada: a sessão ativa reaparece ao abrir o portal.
- Duas medidas de tempo:
  - **Tempo bruto** = fim − início (a "atividade" inteira, com as pausas)
  - **Tempo líquido** = bruto − soma das pausas (o estudo de fato)
- Para trocar de matéria, você finaliza a sessão e inicia outra. Há um atalho para "trocar de matéria" que faz as duas coisas de uma vez.
- Se uma sessão passar de 4h sem pausa, o portal mostra um aviso ("esqueceu o cronômetro ligado?").
- **Lançamento manual:** data, duração, disciplina, tópico e atividade; o horário de início é opcional (`manual = true`, e `horario_informado = false` quando ele não é preenchido).
- **Edição:** qualquer campo de uma sessão finalizada. Corrigir o tempo preenche `editada_em`; mudar só a matéria preserva os horários.
- **Exclusão:** definitiva, com confirmação.
- Ao finalizar uma sessão com tópico, o portal pergunta: "Concluiu o estudo deste tópico?" (sim ou não).

### 2.3 Status dos tópicos
```
não iniciado → em estudo → estudado → em revisão → dominado
```
- **Em estudo:** o tópico tem pelo menos uma sessão registrada.
- **Estudado:** o tópico tem pelo menos uma sessão de `teoria` (ou `lei_seca`) **e** uma de `questoes`, e você respondeu "sim" em "concluiu o estudo?". Sem questões, o portal não deixa marcar como estudado. Nesse momento o portal agenda as revisões R1 (+1 dia), R2 (+7 dias) e R3 (+30 dias).
- **Em revisão:** pelo menos uma revisão foi feita e o ciclo ainda não terminou.
- **Dominado:** a R3 foi concluída **e** as duas últimas revisões tiveram autoavaliação "domino".
- **Regra central:** marcar uma tarefa como concluída nunca transforma o tópico em "dominado". Só o ciclo de revisões faz isso.

### 2.4 Revisões
- Cada revisão é feita como uma sessão de cronômetro do tipo `revisao`, vinculada ao tópico.
- Ao finalizar, você faz uma autoavaliação: **não sei / parcial / domino**.
  - **não sei:** o ciclo recomeça (nova R1 em +1 dia).
  - **parcial:** segue para a próxima revisão, mas o tópico não pode virar "dominado" sem que as duas últimas revisões sejam "domino". Se a R3 for "parcial", o portal agenda uma R3 extra em +15 dias.
  - **domino:** segue normalmente.
- Uma revisão feita com atraso empurra as próximas, para manter os intervalos do ciclo.
- Uma sessão de revisão só conta para o ciclo se a revisão do tópico já estiver na data.
- A nota pode ser dada depois: a revisão fica na tela "Hoje" até ser avaliada.
- Revisões atrasadas continuam pendentes e aparecem em destaque na tela "Hoje".

### 2.5 O que estudar hoje (sugestão simples, sem IA)
1. Primeiro, as revisões do dia e as atrasadas.
2. Com o tempo que sobra da meta, o portal sugere as disciplinas mais atrasadas. Para isso, compara o tempo realizado com o tempo-alvo da disciplina (peso da disciplina × horas totais disponíveis até a prova).
3. Em cada disciplina sugerida, o próximo tópico do roadmap que ainda não foi estudado.

A sugestão é só uma orientação: você pode iniciar o cronômetro em qualquer matéria.

### 2.6 Método de estudo (tipos de atividade e fases)

Cada sessão tem um **tipo de atividade**:

| Tipo | O que é |
|---|---|
| `teoria` | Videoaula ou PDF (um ou outro, não os dois) |
| `questoes` | Questões Cebraspe de certo ou errado sobre o tópico. O resultado é registrado em outro site; aqui conta só o tempo |
| `revisao` | Revisão agendada (2.4) |
| `lei_seca` | Leitura da lei (LGPD, Lei 13.848, Lei 15.352 etc.) |
| `discursiva` | Treino de redação ou situação-problema de até 20 linhas |
| `simulado` | Prova completa ou parcial, cronometrada |

**Regra de ouro do tópico:** teoria → questões **no mesmo dia ou no dia seguinte** → revisões em 1, 7 e 30 dias.

**Fases da preparação** (calculadas a partir da data da prova; as datas abaixo valem para 18/04/2027). O portal mostra a distribuição ideal e a real da semana:

| Fase | Período | Teoria | Questões | Revisão / lei seca | Discursiva / simulado |
|---|---|---|---|---|---|
| 1 – Base | até 28/02 | 50% | 30% | 15% | 5% |
| 2 – Consolidação | 01/03 a 31/03 | 30% | 40% | 20% | 10% |
| 3 – Reta final | 01/04 a 17/04 | 5% | 40% | 35% | 20% |

**Moldes de dia** (sugestão exibida na tela "Hoje"):
- **Dia útil (2h):** cerca de 20 min de revisões pendentes, depois cerca de 100 min em **uma** disciplina (teoria e, em seguida, questões do mesmo tópico).
- **Sábado e domingo (3h):** dois blocos de cerca de 80 min em disciplinas diferentes, mais 20 min de revisão. A partir da fase 2, **um** dos dias do fim de semana vira bloco de discursiva ou de simulado.
- Discursiva: 1 por semana a partir de fevereiro e 2 por semana em abril.
- Simulado: quinzenal a partir de março, sempre no sábado.

**Rodízio das disciplinas:** em vez de uma grade fixa por dia da semana, o portal usa um **ciclo**. A próxima disciplina sugerida é a mais atrasada em relação ao tempo-alvo (2.5), sem repetir a mesma disciplina em dois dias úteis seguidos. Metas a partir de 2h30 viram dois blocos de disciplinas diferentes.

---

## 3. Telas

1. **Hoje (página inicial)**
   - Cronômetro grande, com seletor de disciplina e tópico
   - Meta do dia: líquido feito, meta e percentual
   - Revisões do dia e atrasadas
   - Sugestão do dia
   - Totais do dia, da semana e do mês
2. **Roadmap:** disciplinas em acordeão; dentro de cada uma, os tópicos com status, horas e próxima revisão. Mostra o percentual de tópicos estudados e dominados, por disciplina e no total.
3. **Relatórios**
   - Filtros:
     - **período:** dia, semana, mês ou intervalo personalizado
     - **disciplina:** todas ou uma
     - **métrica:** líquido ou bruto
     - **atividade:** todas ou uma (teoria, questões, revisão, lei seca, discursiva, simulado)
   - Gráficos:
     - horas por dia ou por semana (barras)
     - horas por disciplina
     - planejado x realizado
     - distribuição por atividade na semana x distribuição ideal da fase (2.6)
     - evolução de tópicos estudados e dominados ao longo do tempo
4. **Histórico:** lista de sessões com edição, exclusão e lançamento manual.
5. **Configurações:** disponibilidade semanal, data da prova, importação e edição de disciplinas e tópicos (JSON), e peso das disciplinas.

---

## 4. Modelo de dados (Supabase/Postgres)

```sql
concursos (
  id uuid pk, user_id uuid, nome text, cargo text,
  data_prova date, ativo boolean
)

disponibilidade (
  id uuid pk, user_id uuid,
  dia_semana int,          -- 0 = domingo … 6 = sábado
  minutos int              -- padrão: seg–sex 120, sáb/dom 180
)

disciplinas (
  id uuid pk, concurso_id uuid fk, nome text,
  bloco text,              -- 'basicos' | 'especificos'
  peso numeric,            -- usado no tempo-alvo
  ordem int
)

topicos (
  id uuid pk, disciplina_id uuid fk, titulo text, ordem int,
  status text,             -- nao_iniciado | em_estudo | estudado | em_revisao | dominado
  estudado_em timestamptz, dominado_em timestamptz
)

sessoes (
  id uuid pk, user_id uuid,
  disciplina_id uuid fk, topico_id uuid fk null,
  atividade text,          -- 'teoria' | 'questoes' | 'revisao' | 'lei_seca' | 'discursiva' | 'simulado'
  revisao_id uuid fk null,
  inicio timestamptz, fim timestamptz null,
  status text,             -- 'ativa' | 'pausada' | 'finalizada'
  manual boolean default false,
  segundos_brutos int null, segundos_liquidos int null   -- gravados ao finalizar
)
-- índice único parcial: uma única sessão com status in ('ativa','pausada') por user_id

pausas (
  id uuid pk, sessao_id uuid fk,
  inicio timestamptz, fim timestamptz null
)

revisoes (
  id uuid pk, topico_id uuid fk,
  numero int,              -- 1, 2, 3 (ou 3 extra)
  agendada_para date, feita_em timestamptz null,
  avaliacao text null      -- 'nao_sei' | 'parcial' | 'domino'
)
```

- Todas as tabelas com Row Level Security, cada uma filtrando por `user_id` (direto ou via join).
- Os relatórios saem de views SQL, como `horas_por_dia` e `horas_por_disciplina`, que agregam `sessoes`.
- Datas sempre em UTC no banco e exibidas no fuso `America/Sao_Paulo`. O "dia" de uma sessão é o dia local do início dela.

---

## 5. Formato do JSON de importação

```json
{
  "concurso": { "nome": "ANPD 2026", "cargo": "Cargo 1 – Dados e Regulação", "data_prova": "2027-04-18" },
  "disciplinas": [
    {
      "nome": "Estatística, Programação e Análise de Dados",
      "bloco": "especificos",
      "peso": 1.5,
      "topicos": ["Estatística descritiva", "Probabilidade", "..."]
    }
  ]
}
```

O arquivo completo de importação do Cargo 1 é o `roadmap-anpd-cargo1.json`: 10 disciplinas e 103 tópicos, tirados do item 17 do edital. Os pesos são editáveis. As horas-alvo abaixo consideram cerca de 265 h até a prova (16 h por semana).

| Bloco | Disciplina | Tópicos | Peso | Horas-alvo |
|---|---|---|---|---|
| Básicos (P1, 50 itens + redação) | Língua Portuguesa | 14 | 1.5 | ~34 h |
| | Ética Pública | 4 | 0.5 | ~11 h |
| | Noções de Regulação e Agências Reguladoras | 12 | 1.0 | ~23 h |
| | Noções de Direito Administrativo | 11 | 1.25 | ~28 h |
| | Proteção de Dados, ECA Digital e Plataformas | 15 | 1.75 | ~40 h |
| Específicos (P2, 70 itens + discursiva) | Estatística, Programação e Análise de Dados | 10 | 1.25 | ~28 h |
| | Aprendizado de Máquina e IA | 11 | 1.25 | ~28 h |
| | Ciência de Dados | 12 | 1.0 | ~23 h |
| | Economia | 7 | 1.25 | ~28 h |
| | Regulação | 7 | 1.0 | ~23 h |

---

## 6. Stack
- Next.js (App Router) + TypeScript + Tailwind CSS
- Supabase: Postgres, Auth (um usuário, login por e-mail) e RLS
- Recharts para os gráficos
- Deploy na Vercel (plano Hobby, uso pessoal)

## 7. Ordem de desenvolvimento (cada etapa validada antes da próxima)
1. Setup do projeto, Supabase, login e migrations do esquema
2. Configurações: disponibilidade e importação do JSON de disciplinas e tópicos
3. **Cronômetro:** iniciar, pausar, retomar, finalizar, recuperação após recarregar e trava de sessão única
4. Histórico: edição e lançamento manual
5. Tela "Hoje": meta do dia, totais e cronômetro
6. Roadmap: status dos tópicos e ciclo de revisões
7. Relatórios: filtros e gráficos
8. Sugestão do dia (tempo-alvo por disciplina)

## 8. Critérios de aceite do cronômetro
- Recarregar a página com uma sessão ativa mostra o tempo correto, com tolerância de 1 segundo.
- Abrir o portal em outra aba mostra a mesma sessão; não é possível iniciar uma segunda.
- Uma pausa de 10 min numa sessão de 60 min resulta em 60 min brutos e 50 min líquidos.
- Uma sessão que atravessa a meia-noite conta no dia do início.
- Editar os horários de uma sessão recalcula os tempos bruto e líquido.
