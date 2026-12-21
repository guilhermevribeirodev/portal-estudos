// Testa as migrations num Postgres em memória (PGlite), imitando o login do Supabase.
// Rodar com: npm test
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "fs";
const db = new PGlite();
const q = async (s, p) => (await db.query(s, p)).rows;
const v = async (s, p) => Object.values((await q(s, p))[0])[0];
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role authenticated; create role anon;
  grant usage on schema public, auth to authenticated;
`);
const RAIZ = new URL("..", import.meta.url);
const migration = (nome) => readFileSync(new URL(`supabase/migrations/${nome}`, RAIZ), "utf8");
const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
const as = (uid) => db.exec(`reset role; set request.jwt.claim.sub = '${uid}'; set role authenticated;`);
const sudo = async (sql) => { await db.exec("reset role;"); await db.exec(sql); await as(A); };
let falhas = 0, total = 0;
const ok = (c, m) => { total++; if (!c) falhas++; console.log((c ? "ok    " : "FALHA ") + m); };
const erro = async (fn) => { try { await fn(); return ""; } catch (e) { return e.message; } };

await db.exec(migration("0001_schema.sql"));
await db.exec(migration("0002_roadmap_e_cronometro.sql"));
await q("insert into auth.users values ($1,'a@x'),($2,'b@x')", [A, B]);

// Dados criados ANTES da 0003, como no banco real do usuário.
await as(A);
await q("select importar_roadmap($1::jsonb)", [readFileSync(new URL("docs/roadmap-anpd-cargo1.json", RAIZ), "utf8")]);
const econ = await v("select id from disciplinas where nome='Economia'");
const port = await v("select id from disciplinas where nome='Língua Portuguesa'");
const [t1, t2] = (await q("select id from topicos where disciplina_id=$1 order by ordem limit 2", [econ])).map((r) => r.id);
await q("select iniciar_sessao($1,'teoria',$2)", [econ, t1]);
await sudo("update sessoes set inicio = now() - interval '50 minutes 20 seconds'");
await db.exec("reset role;");
const sql3 = migration("0003_historico_revisoes_relatorios.sql");
await db.exec(sql3); await db.exec(sql3);
await as(A);
ok(await v("select versao_esquema()") === 3, "0003 aplica por cima de dados existentes e pode rodar 2 vezes");
ok(await v("select count(*)::int from sessoes where status='ativa'") === 1, "sessão em andamento sobrevive à migration");

const f = await v("select finalizar_sessao()");
ok(f.topico_id === t1 && f.tem_teoria && !f.tem_questoes && f.topico_status === "em_estudo" && f.segundos_liquidos === 3020, "finalizar devolve o que perguntar");
const s1 = f.id;
ok((await erro(() => q("select concluir_topico($1)", [t1]))).includes("questões"), "não conclui sem questões");

// ---- Histórico
const hoje = await v("select _hoje()::text");
const man = (o = {}) => q("select salvar_sessao($1,$2,$3,$4,$5,$6,$7,$8) id",
  [o.id ?? null, o.d ?? econ, o.a ?? "questoes", o.t === undefined ? t1 : o.t, o.dia ?? hoje, o.h ?? null, o.s ?? 5400, o.p ?? 0]).then((r) => r[0].id);
const dia = (n) => v(`select (_hoje() - ${n})::text`);
const ses = async (id) => (await q("select *, dia::text dia, to_char(inicio at time zone 'America/Sao_Paulo','HH24:MI:SS') h from vw_sessoes_finalizadas where id=$1", [id]))[0];
const m1 = await man({ dia: await dia(3) });
let s = await ses(m1);
ok(s.manual && !s.horario_informado && s.segundos_liquidos === 5400 && s.segundos_brutos === 5400 && s.dia === await dia(3), "lançamento por data e duração");
ok((await erro(async () => man({ dia: await dia(-1) }))).includes("futuro"), "recusa data futura");
ok((await erro(() => man({ s: 0 }))).includes("maior que zero"), "recusa duração zero");
ok((await erro(() => man({ s: 86000, p: 1000 }))).includes("24 horas"), "recusa mais de 24h");
ok((await erro(() => man({ h: "23:59", s: 36000 }))).includes("futuro"), "recusa sessão que terminaria no futuro");
ok((await erro(() => man({ d: port }))).includes("não pertence"), "recusa tópico de outra disciplina");
const m2 = await man({ dia: await dia(2), h: "19:00", s: 3600, p: 600, a: "teoria", t: t2 });
s = await ses(m2);
ok(s.h === "19:00:00" && s.segundos_brutos === 4200 && s.segundos_liquidos === 3600, "com horário e pausa: 60 líquidos, 70 brutos");
ok(await v("select status from topicos where id=$1", [t2]) === "em_estudo", "lançamento põe o tópico em estudo");

const antes = await ses(s1);
await man({ id: s1, a: "lei_seca", dia: antes.dia, h: antes.h.slice(0, 5), s: antes.segundos_liquidos });
s = await ses(s1);
ok(s.atividade === "lei_seca" && s.h === antes.h && s.segundos_liquidos === 3020 && !s.editada_em, "mudar só a atividade preserva horário e segundos");
await man({ id: s1, a: "teoria", dia: antes.dia, h: antes.h.slice(0, 5), s: 1800 });
s = await ses(s1);
ok(s.segundos_liquidos === 1800 && s.editada_em && !s.manual, "corrigir o tempo marca como editada");
await man({ id: m2, a: "teoria", t: null, d: port, dia: await dia(2), h: "19:00", s: 3600, p: 600 });
ok(await v("select status from topicos where id=$1", [t2]) === "nao_iniciado", "tirar a única sessão do tópico devolve a 'não iniciado'");
const m3 = await man({ t: t2 });
await q("select excluir_sessao($1)", [m3]);
ok(await v("select status from topicos where id=$1", [t2]) === "nao_iniciado" && !(await ses(m3)), "excluir sessão também sincroniza o tópico");
ok((await erro(() => q("select excluir_sessao($1)", [m3]))).includes("não encontrada"), "excluir duas vezes dá erro claro");

// ---- Revisões
await q("select concluir_topico($1)", [t1]);
const pend = async (t = t1) => (await q("select numero, extra, (agendada_para - _hoje()) d from revisoes where topico_id=$1 and feita_em is null order by agendada_para, numero", [t])).map((r) => `${r.numero}${r.extra ? "x" : ""}:${r.d}`).join(" ");
const status = (t = t1) => v("select status from topicos where id=$1", [t]);
ok(await status() === "estudado" && await pend() === "1:1 2:7 3:30", "concluir agenda 1, 7 e 30 dias");
ok((await erro(() => q("select concluir_topico($1)", [t1]))).includes("já foi"), "não conclui duas vezes");
ok(await v("select revisao_id from sessoes where id=$1", [await man({ a: "revisao" })]) === null, "revisão antes da data não consome a agendada");
const passar = (n) => sudo(`update revisoes set agendada_para = agendada_para - ${n} where feita_em is null`);
const revisar = async (nota, t = t1) => {
  await q("select iniciar_sessao($1,'revisao',$2)", [econ, t]);
  const r = await v("select finalizar_sessao()");
  return { r, x: await v("select avaliar_revisao($1,$2)", [r.revisao_id, nota]) };
};
await passar(1);
const rid = await v("select id from vw_proximas_revisoes where topico_id=$1", [t1]);
ok((await erro(() => q("select avaliar_revisao($1,'domino')", [rid]))).includes("Registre o tempo"), "não avalia sem sessão");
await man({ a: "revisao" });
ok(await v("select falta_avaliar from vw_proximas_revisoes where topico_id=$1", [t1]) === true, "revisão lançada à mão fica 'falta avaliar'");
await q("select avaliar_revisao($1,'parcial')", [rid]);
ok(await status() === "em_revisao" && await pend() === "2:6 3:29", "R1 parcial no dia segue o ciclo");
ok((await erro(() => q("select avaliar_revisao($1,'domino')", [rid]))).includes("já foi"), "não avalia duas vezes");
await passar(10); // R2 com 4 dias de atraso
await revisar("parcial");
ok(await pend() === "3:23", "R2 atrasada empurra a R3 para +23");
await passar(23);
let r = await revisar("domino");
ok(r.x.status === "em_revisao" && await pend() === "3x:15", "R3 'domino' após R2 'parcial' ainda não domina: extra em 15 dias");
await passar(15);
r = await revisar("domino");
ok(r.x.status === "dominado" && await pend() === "" && await v("select dominado_em is not null from topicos where id=$1", [t1]), "duas 'domino' seguidas → dominado");
await q("select reabrir_topico($1)", [t1]);
ok(await status() === "em_estudo" && await pend() === "", "reabrir volta para em estudo");
await q("select concluir_topico($1)", [t1]);
await passar(1); await revisar("domino"); await passar(6);
r = await revisar("nao_sei");
ok(await status() === "em_revisao" && await pend() === "1:1 2:7 3:30", "'não sei' recomeça o ciclo");

// ---- trocar
await q("select iniciar_sessao($1,'teoria',$2)", [econ, t2]);
const tr = await v("select trocar_sessao($1,'questoes')", [port]);
ok(tr.topico_id === t2 && (await v("select sessao_atual()")).sessao.disciplina === "Língua Portuguesa", "trocar devolve a anterior e inicia a nova");
await q("select finalizar_sessao()");

// ---- somas
const rel = async (...p) => v("select relatorio_horas($1,$2,$3,$4)", p);
const tudo = await rel(await dia(400), hoje, null, null);
const direto = (await q("select count(*)::int n, sum(segundos_liquidos)::int l, sum(segundos_brutos)::int b from vw_sessoes_finalizadas"))[0];
const soma = (l, k) => l.reduce((a, x) => a + x[k], 0);
ok(tudo.sessoes === direto.n && tudo.liquidos === direto.l && tudo.brutos === direto.b, `relatório bate com as sessões (${direto.l}s em ${direto.n})`);
ok(["por_dia", "por_disciplina", "por_atividade"].every((k) => soma(tudo[k], "liquidos") === direto.l && soma(tudo[k], "brutos") === direto.b), "as três quebras somam o total");
const so = await rel(await dia(2), await dia(2), port, "teoria");
ok(so.liquidos === 3600 && so.brutos === 4200, "filtros de período, disciplina e atividade");
const vazio = await rel(await dia(300), await dia(200), null, null);
ok(vazio.sessoes === 0 && vazio.liquidos === 0 && vazio.por_dia.length === 0, "período vazio devolve zeros");
const rh = await v("select resumo_horas()");
ok(rh.hoje === await v("select sum(segundos_liquidos)::int from vw_sessoes_finalizadas where dia=_hoje()") && rh.semana >= rh.hoje && rh.mes >= rh.hoje, "resumo hoje/semana/mês");
const tpd = await q("select t.*, d.nome from tempo_por_disciplina() t join disciplinas d on d.id=t.disciplina_id");
ok(tpd.length === 10 && soma(tpd, "segundos_total") === direto.l, "tempo por disciplina cobre as 10 e soma o total");

// ---- dois concursos
await q(`select importar_roadmap('{"concurso":{"nome":"Outro"},"disciplinas":[{"nome":"X","bloco":"basicos","topicos":["a"]}]}')`);
ok((await v("select resumo_horas()")).mes === 0 && await v("select count(*)::int from concursos where ativo") === 1, "concurso novo começa do zero");
await q("select ativar_concurso((select id from concursos where nome='ANPD 2026'))");
ok((await v("select resumo_horas()")).mes === rh.mes && await v("select nome from concursos where ativo") === "ANPD 2026", "voltar ao concurso anterior traz tudo de volta");

// ---- isolamento
await as(B);
for (const x of ["vw_topicos", "vw_proximas_revisoes", "vw_sessoes_finalizadas"]) ok(await v(`select count(*)::int from ${x}`) === 0, `B não vê ${x}`);
ok((await erro(() => q("select concluir_topico($1)", [t2]))).includes("não encontrado") && (await erro(() => q("select excluir_sessao($1)", [m1]))).includes("não encontrada")
  && (await erro(() => q("select reabrir_topico($1)", [t1]))) !== "" && (await erro(() => q("select ativar_concurso($1)", [econ]))) !== "", "B não altera nada de A");
await db.exec("reset role; set role anon;");
ok((await erro(() => q("select resumo_horas()"))) !== "" && (await erro(() => q("select * from vw_topicos"))) !== "", "anônimo não lê nada");
console.log(`\n${total - falhas}/${total} passaram`);
process.exit(falhas ? 1 : 0);
