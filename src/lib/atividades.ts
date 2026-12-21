export const ATIVIDADES = [
  { valor: "teoria", rotulo: "Teoria" },
  { valor: "questoes", rotulo: "Questões" },
  { valor: "revisao", rotulo: "Revisão" },
  { valor: "lei_seca", rotulo: "Lei seca" },
  { valor: "discursiva", rotulo: "Discursiva" },
  { valor: "simulado", rotulo: "Simulado" },
] as const;

export type Atividade = (typeof ATIVIDADES)[number]["valor"];

export function rotuloAtividade(valor: string) {
  return ATIVIDADES.find((a) => a.valor === valor)?.rotulo ?? valor;
}
