import { diaDaSemana } from "./datas.ts";
import type { Atividade } from "./atividades.ts";

export type TopicoParaSugestao = {
  id: string;
  titulo: string;
  status: string;
  tem_teoria: boolean;
  tem_questoes: boolean;
};

export type DisciplinaParaSugestao = {
  id: string;
  nome: string;
  peso: number;
  topicos: TopicoParaSugestao[];
  segundosTotal: number;
  /** Sem contar revisões. */
  segundosHoje: number;
  estudouOntem: boolean;
};

export type Bloco = {
  disciplinaId: string;
  disciplina: string;
  topicoId: string | null;
  topico: string | null;
  atividade: Atividade;
  minutos: number;
  dica: string;
};

const MINUTOS_REVISAO = 20;
const META_PARA_DOIS_BLOCOS = 150;
const MENOR_BLOCO = 10;

/**
 * O que estudar com o tempo que resta hoje, sem contar as revisões devidas (que vêm antes).
 *
 * - Meta de até 2h30 vira um bloco; acima disso, dois blocos de disciplinas diferentes.
 * - Quem já foi estudada hoje continua na frente, até completar o bloco dela.
 * - Depois, a mais atrasada: menor tempo estudado em relação ao peso.
 * - A mesma disciplina não se repete em dois dias úteis seguidos.
 */
export function sugerirBlocos(opcoes: {
  disciplinas: DisciplinaParaSugestao[];
  hoje: string;
  metaMinutos: number;
  minutosFeitos: number;
  temRevisaoDevida: boolean;
}): Bloco[] {
  const { disciplinas, hoje, metaMinutos, minutosFeitos, temRevisaoDevida } = opcoes;
  const reserva = temRevisaoDevida ? MINUTOS_REVISAO : 0;
  let resta = metaMinutos - minutosFeitos - reserva;
  if (resta < MENOR_BLOCO) return [];

  const quantidade = metaMinutos >= META_PARA_DOIS_BLOCOS ? 2 : 1;
  const tamanho = (metaMinutos - reserva) / quantidade;

  const deHoje = disciplinas.filter((d) => d.segundosHoje > 0).sort((a, b) => b.segundosHoje - a.segundosHoje);
  const semana = diaDaSemana(hoje);
  const evitaRepetir = semana >= 2 && semana <= 5; // hoje e ontem são dias úteis
  const demais = disciplinas
    .filter((d) => d.segundosHoje === 0)
    .sort(
      (a, b) =>
        Number(evitaRepetir && a.estudouOntem) - Number(evitaRepetir && b.estudouOntem) ||
        a.segundosTotal / a.peso - b.segundosTotal / b.peso ||
        b.peso - a.peso,
    );

  const blocos: Bloco[] = [];
  for (const d of [...deHoje, ...demais].slice(0, Math.max(quantidade, deHoje.length))) {
    const minutos = Math.round(Math.min(tamanho - d.segundosHoje / 60, resta));
    if (minutos < MENOR_BLOCO) continue;
    blocos.push({ disciplinaId: d.id, disciplina: d.nome, minutos, ...proximoPasso(d.topicos) });
    resta -= minutos;
  }
  return blocos;
}

function proximoPasso(topicos: TopicoParaSugestao[]): Pick<Bloco, "topicoId" | "topico" | "atividade" | "dica"> {
  const t = topicos.find((x) => x.status === "em_estudo") ?? topicos.find((x) => x.status === "nao_iniciado");
  if (!t) {
    return { topicoId: null, topico: null, atividade: "questoes", dica: "Todos os tópicos estudados: faça questões misturadas." };
  }
  const base = { topicoId: t.id, topico: t.titulo };
  if (!t.tem_teoria) {
    return { ...base, atividade: "teoria", dica: "Teoria primeiro e, em seguida, questões do mesmo tópico." };
  }
  if (!t.tem_questoes) {
    return { ...base, atividade: "questoes", dica: "A teoria já foi: agora, questões sobre este tópico." };
  }
  return { ...base, atividade: "questoes", dica: "Já dá para concluir este tópico, ou reforçar com mais questões." };
}
