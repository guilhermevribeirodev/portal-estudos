import { diaDaSemana, diasEntre, somarDias } from "./datas.ts";
import type { Atividade } from "./atividades.ts";

/** As atividades agrupadas como na distribuição ideal de cada fase (docs/SPEC.md, 2.6). */
export const GRUPOS = [
  { id: "teoria", rotulo: "Teoria", atividades: ["teoria"] },
  { id: "questoes", rotulo: "Questões", atividades: ["questoes"] },
  { id: "revisao", rotulo: "Revisão e lei seca", atividades: ["revisao", "lei_seca"] },
  { id: "pratica", rotulo: "Discursiva e simulado", atividades: ["discursiva", "simulado"] },
] as const satisfies readonly { id: string; rotulo: string; atividades: readonly Atividade[] }[];

export type GrupoId = (typeof GRUPOS)[number]["id"];

export type Fase = { numero: 1 | 2 | 3; nome: string; ideal: Record<GrupoId, number> };

const FASES: Record<1 | 2 | 3, Fase> = {
  1: { numero: 1, nome: "Base", ideal: { teoria: 50, questoes: 30, revisao: 15, pratica: 5 } },
  2: { numero: 2, nome: "Consolidação", ideal: { teoria: 30, questoes: 40, revisao: 20, pratica: 10 } },
  3: { numero: 3, nome: "Reta final", ideal: { teoria: 5, questoes: 40, revisao: 35, pratica: 20 } },
};

// Contadas a partir da prova, para acompanharem uma mudança de data.
// Com a prova em 18/04/2027: consolidação a partir de 01/03 e reta final a partir de 01/04.
const DIAS_CONSOLIDACAO = 48;
const DIAS_RETA_FINAL = 17;
const DIAS_PRIMEIRA_DISCURSIVA = 76; // 01/02

export function faseEm(dia: string, dataProva: string | null): Fase {
  if (!dataProva) return FASES[1];
  const faltam = diasEntre(dia, dataProva);
  if (faltam <= DIAS_RETA_FINAL) return FASES[3];
  return faltam <= DIAS_CONSOLIDACAO ? FASES[2] : FASES[1];
}

/** Minutos previstos pela disponibilidade semanal, de `inicio` a `fim` (inclusive). */
export function minutosPlanejados(disponibilidade: number[], inicio: string, fim: string) {
  let total = 0;
  for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) total += disponibilidade[diaDaSemana(dia)];
  return total;
}

/**
 * Horas-alvo do concurso, em segundos: o que já foi estudado mais o que ainda cabe até a véspera da prova.
 * Cada disciplina fica com a fatia do seu peso.
 */
export function segundosAlvo(opcoes: {
  disponibilidade: number[];
  hoje: string;
  dataProva: string | null;
  segundosEstudados: number;
  segundosHoje: number;
}) {
  const { disponibilidade, hoje, dataProva, segundosEstudados, segundosHoje } = opcoes;
  if (!dataProva) return null;
  const restante = minutosPlanejados(disponibilidade, hoje, somarDias(dataProva, -1)) * 60;
  return segundosEstudados + Math.max(0, restante - segundosHoje);
}

/** Lembrete de discursiva ou simulado do dia, quando houver. */
export function treinoDoDia(dia: string, dataProva: string | null): string | null {
  if (!dataProva) return null;
  const faltam = diasEntre(dia, dataProva);
  const semana = diaDaSemana(dia);
  if (faltam <= 1 || faltam > DIAS_PRIMEIRA_DISCURSIVA) return null;

  const simuladoNoSabado = (faltamNoSabado: number) =>
    faltamNoSabado <= DIAS_CONSOLIDACAO && faltamNoSabado > 1 && Math.floor(faltamNoSabado / 7) % 2 === 1;

  if (semana === 6) {
    return simuladoNoSabado(faltam)
      ? "Sábado de simulado: reserve o bloco de hoje para uma prova cronometrada."
      : "Dia de treinar a discursiva: um texto de até 20 linhas.";
  }
  // Na semana do simulado, a discursiva passa para o domingo; na reta final, há uma extra.
  if (semana === 0 && (simuladoNoSabado(faltam + 1) || faltam <= DIAS_RETA_FINAL)) {
    return "Dia de treinar a discursiva: um texto de até 20 linhas.";
  }
  return null;
}
