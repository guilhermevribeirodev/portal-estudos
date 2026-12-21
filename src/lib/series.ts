import { dataCurta, dataPorExtenso, hojeIso, inicioDaSemana, somarDias } from "./datas.ts";
import { minutosPlanejados } from "./plano.ts";

export type HorasDoDia = { dia: string; segundos: number };
export type Intervalo = { inicio: string; fim: string };

const MAXIMO_DE_DIAS = 31;

/** Todos os dias do intervalo, inclusive. */
export function listarDias({ inicio, fim }: Intervalo) {
  const dias = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) dias.push(d);
  return dias;
}

/**
 * Horas feitas e previstas por dia (até 31 dias) ou por semana. `fatia` é a parte do tempo previsto
 * que cabe ao filtro (o peso da disciplina); nula quando não há previsão para comparar.
 * Antes de `inicioDoPlano` nada era previsto.
 */
export function montarColunas(opcoes: {
  intervalo: Intervalo;
  horas: HorasDoDia[];
  disponibilidade: number[];
  inicioDoPlano: string;
  fatia: number | null;
}) {
  const { intervalo, horas, disponibilidade, inicioDoPlano, fatia } = opcoes;
  const dias = listarDias(intervalo);
  const porSemana = dias.length > MAXIMO_DE_DIAS;
  const feito = new Map(horas.map((h) => [h.dia, h.segundos]));

  return [...Map.groupBy(dias, (d) => (porSemana ? inicioDaSemana(d) : d))].map(([chave, grupo]) => ({
    chave,
    rotulo: dataCurta(grupo[0]),
    titulo: porSemana ? `${dataCurta(grupo[0])} a ${dataCurta(grupo[grupo.length - 1])}` : dataPorExtenso(chave),
    segundos: grupo.reduce((soma, d) => soma + (feito.get(d) ?? 0), 0),
    previsto:
      fatia === null
        ? null
        : grupo.reduce((soma, d) => soma + (d >= inicioDoPlano ? minutosPlanejados(disponibilidade, d, d) * 60 : 0), 0) * fatia,
  }));
}

/** Tópicos estudados e dominados acumulados em cada dia do intervalo. */
export function montarEvolucao(topicos: { estudado_em: string | null; dominado_em: string | null }[], intervalo: Intervalo) {
  const diasDe = (campo: "estudado_em" | "dominado_em") =>
    topicos.flatMap((t) => (t[campo] ? [hojeIso(new Date(t[campo]))] : []));
  const estudados = diasDe("estudado_em");
  const dominados = diasDe("dominado_em");
  return listarDias(intervalo).map((dia) => ({
    dia,
    estudados: estudados.filter((d) => d <= dia).length,
    dominados: dominados.filter((d) => d <= dia).length,
  }));
}
