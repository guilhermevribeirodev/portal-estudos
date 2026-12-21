import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { dataRelativa, diaDaSemana, hojeIso, inicioDaSemana, somarDias } from "../src/lib/datas.ts";
import { faseEm, minutosPlanejados, segundosAlvo, treinoDoDia } from "../src/lib/plano.ts";
import { lerPeriodo } from "../src/lib/periodos.ts";
import { sugerirBlocos, type DisciplinaParaSugestao } from "../src/lib/sugestao.ts";
import { montarColunas, montarEvolucao } from "../src/lib/series.ts";
import { calcularTempos, formatarDuracao, formatarRelogio } from "../src/lib/tempo.ts";

const PROVA = "2027-04-18";
const SEMANA = [180, 120, 120, 120, 120, 120, 180];

describe("datas", () => {
  it("usa o dia de Brasília, não o do servidor", () => {
    assert.equal(hojeIso(new Date("2026-12-22T01:30:00Z")), "2026-12-21");
    assert.equal(hojeIso(new Date("2026-12-22T03:00:00Z")), "2026-12-22");
  });
  it("a semana começa na segunda, inclusive vista do domingo", () => {
    assert.equal(inicioDaSemana("2026-12-21"), "2026-12-21");
    assert.equal(inicioDaSemana("2026-12-27"), "2026-12-21");
    assert.equal(diaDaSemana("2027-04-18"), 0);
  });
  it("atravessa mês e ano", () => assert.equal(somarDias("2026-12-31", 1), "2027-01-01"));
  it("descreve datas próximas", () => {
    assert.equal(dataRelativa("2026-12-18", "2026-12-21"), "há 3 dias");
    assert.equal(dataRelativa("2026-12-22", "2026-12-21"), "amanhã");
  });
});

describe("plano", () => {
  it("muda de fase nas datas do SPEC", () => {
    const fase = (d: string) => faseEm(d, PROVA).numero;
    assert.deepEqual(["2027-02-28", "2027-03-01", "2027-03-31", "2027-04-01"].map(fase), [1, 2, 2, 3]);
  });
  it("cada distribuição ideal soma 100%", () => {
    for (const d of ["2027-01-01", "2027-03-10", "2027-04-10"]) {
      assert.equal(Object.values(faseEm(d, PROVA).ideal).reduce((a, b) => a + b), 100);
    }
  });
  it("uma semana cheia tem 16h", () => {
    assert.equal(minutosPlanejados(SEMANA, "2026-12-21", "2026-12-27"), 16 * 60);
    assert.equal(minutosPlanejados(SEMANA, "2026-12-27", "2026-12-21"), 0);
  });
  it("alvo soma o feito ao que resta, sem contar hoje duas vezes", () => {
    const base = { disponibilidade: SEMANA, hoje: "2027-04-16", dataProva: PROVA };
    assert.equal(segundosAlvo({ ...base, segundosEstudados: 0, segundosHoje: 0 }), 5 * 3600);
    assert.equal(segundosAlvo({ ...base, segundosEstudados: 3600, segundosHoje: 3600 }), 5 * 3600);
  });
  it("simulado é quinzenal, aos sábados de março em diante, e nunca na véspera", () => {
    const simulados = [];
    for (let d = "2027-02-01"; d < PROVA; d = somarDias(d, 1)) if (treinoDoDia(d, PROVA)?.includes("simulado")) simulados.push(d);
    assert.deepEqual(simulados, ["2027-03-13", "2027-03-27", "2027-04-10"]);
    assert.equal(treinoDoDia("2027-01-30", PROVA), null);
    assert.match(treinoDoDia("2027-02-06", PROVA) ?? "", /discursiva/);
    assert.match(treinoDoDia("2027-03-14", PROVA) ?? "", /discursiva/);
  });
});

describe("períodos", () => {
  const hoje = "2026-12-21";
  it("resolve os atalhos", () => {
    assert.deepEqual(lerPeriodo({ periodo: "mes" }, hoje, "semana"), { id: "mes", inicio: "2026-12-01", fim: hoje });
    assert.equal(lerPeriodo({}, hoje, "30dias").inicio, "2026-11-22");
  });
  it("tolera URL inválida e datas invertidas", () => {
    assert.equal(lerPeriodo({ periodo: "xyz" }, hoje, "semana").id, "semana");
    assert.deepEqual(lerPeriodo({ periodo: "personalizado", de: "2026-12-10", ate: "2026-12-01" }, hoje, "mes"), {
      id: "personalizado", inicio: "2026-12-01", fim: "2026-12-10",
    });
    assert.equal(lerPeriodo({ periodo: "personalizado", de: "2026-99-99" }, hoje, "mes").inicio, "2026-12-01");
  });
});

describe("sugestão do dia", () => {
  const topico = (id: string, extra = {}) => ({ id, titulo: id, status: "nao_iniciado", tem_teoria: false, tem_questoes: false, ...extra });
  const disc = (id: string, extra: Partial<DisciplinaParaSugestao> = {}): DisciplinaParaSugestao => ({
    id, nome: id, peso: 1, topicos: [topico(`${id}1`)], segundosTotal: 0, segundosHoje: 0, estudouOntem: false, ...extra,
  });
  const base = { hoje: "2026-12-22", metaMinutos: 120, minutosFeitos: 0, temRevisaoDevida: false };
  const ids = (b: ReturnType<typeof sugerirBlocos>) => b.map((x) => `${x.disciplinaId}:${x.minutos}`);

  it("no começo, prioriza o maior peso", () => {
    assert.deepEqual(ids(sugerirBlocos({ ...base, disciplinas: [disc("a"), disc("b", { peso: 1.75 })] })), ["b:120"]);
  });
  it("escolhe a mais atrasada em relação ao peso", () => {
    const disciplinas = [disc("a", { peso: 2, segundosTotal: 7200 }), disc("b", { peso: 1, segundosTotal: 5400 })];
    assert.deepEqual(ids(sugerirBlocos({ ...base, disciplinas })), ["a:120"]);
  });
  it("não repete a de ontem em dias úteis seguidos, mas repete na segunda", () => {
    const disciplinas = [disc("a", { estudouOntem: true }), disc("b", { segundosTotal: 9000 })];
    assert.deepEqual(ids(sugerirBlocos({ ...base, disciplinas })), ["b:120"]);
    assert.deepEqual(ids(sugerirBlocos({ ...base, hoje: "2026-12-21", disciplinas })), ["a:120"]);
  });
  it("reserva 20 min para revisões devidas", () => {
    assert.deepEqual(ids(sugerirBlocos({ ...base, temRevisaoDevida: true, disciplinas: [disc("a")] })), ["a:100"]);
  });
  it("no fim de semana propõe dois blocos diferentes", () => {
    assert.deepEqual(ids(sugerirBlocos({ ...base, hoje: "2026-12-26", metaMinutos: 180, disciplinas: [disc("a"), disc("b"), disc("c")] })), ["a:90", "b:90"]);
  });
  it("continua a disciplina de hoje pelo tempo que falta", () => {
    const disciplinas = [disc("a"), disc("b", { segundosHoje: 3600, segundosTotal: 3600 })];
    assert.deepEqual(ids(sugerirBlocos({ ...base, minutosFeitos: 60, disciplinas })), ["b:60"]);
  });
  it("com a meta cumprida, ou em dia de folga, não sugere nada", () => {
    assert.deepEqual(sugerirBlocos({ ...base, minutosFeitos: 115, disciplinas: [disc("a")] }), []);
    assert.deepEqual(sugerirBlocos({ ...base, metaMinutos: 0, disciplinas: [disc("a")] }), []);
  });
  it("aponta o próximo passo do tópico", () => {
    const passo = (...topicos: ReturnType<typeof topico>[]) => sugerirBlocos({ ...base, disciplinas: [disc("a", { topicos })] })[0];
    assert.equal(passo(topico("x")).atividade, "teoria");
    const meio = passo(topico("x", { status: "dominado" }), topico("y"), topico("z", { status: "em_estudo", tem_teoria: true }));
    assert.deepEqual([meio.topicoId, meio.atividade], ["z", "questoes"]);
    assert.equal(passo(topico("x", { status: "estudado" })).topicoId, null);
  });
});

describe("tempo", () => {
  const sessao = {
    id: "s", disciplina_id: "d", disciplina: "D", topico_id: null, topico: null, atividade: "teoria", status: "ativa" as const,
    inicio: "2026-12-21T19:00:00Z", segundos_pausados: 600, pausa_aberta_desde: null,
  };
  const agora = Date.parse("2026-12-21T20:00:00Z");
  it("desconta pausas fechadas e a que está aberta", () => {
    assert.deepEqual(calcularTempos(sessao, agora), { bruto: 3600, liquido: 3000 });
    assert.deepEqual(calcularTempos({ ...sessao, pausa_aberta_desde: "2026-12-21T19:50:00Z" }, agora), { bruto: 3600, liquido: 2400 });
  });
  it("formata", () => {
    assert.equal(formatarRelogio(3725), "1:02:05");
    assert.deepEqual([0, 45, 300, 3900, 7200].map(formatarDuracao), ["0h", "<1min", "5min", "1h05", "2h"]);
  });
});

describe("séries dos relatórios", () => {
  const base = { disponibilidade: SEMANA, inicioDoPlano: "2026-12-21", fatia: 1 };
  it("mostra todos os dias, e só prevê a partir do início do plano", () => {
    const c = montarColunas({ ...base, intervalo: { inicio: "2026-12-20", fim: "2026-12-22" }, horas: [{ dia: "2026-12-21", segundos: 60 }] });
    assert.deepEqual(c.map((x) => [x.segundos, x.previsto]), [[0, 0], [60, 7200], [0, 7200]]);
  });
  it("agrupa por semana acima de 31 dias, sem perder tempo", () => {
    const horas = [{ dia: "2026-12-21", segundos: 100 }, { dia: "2026-12-27", segundos: 50 }, { dia: "2027-02-03", segundos: 7 }];
    const c = montarColunas({ ...base, fatia: 0.5, intervalo: { inicio: "2026-12-21", fim: "2027-02-03" }, horas });
    assert.equal(c.length, 7);
    assert.deepEqual([c[0].segundos, c[0].previsto, c[6].segundos], [150, 8 * 3600, 7]);
  });
  it("acumula os tópicos no dia de Brasília", () => {
    const e = montarEvolucao(
      [{ estudado_em: "2026-12-22T01:00:00Z", dominado_em: null }, { estudado_em: "2026-12-01T12:00:00Z", dominado_em: "2026-12-22T12:00:00Z" }],
      { inicio: "2026-12-20", fim: "2026-12-22" },
    );
    assert.deepEqual(e.map((p) => [p.estudados, p.dominados]), [[1, 0], [2, 0], [2, 1]]);
  });
});
