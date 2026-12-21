"use server";

import { chamarBanco } from "@/lib/acoes";

export type DadosSessao = {
  id: string | null;
  disciplinaId: string;
  topicoId: string | null;
  atividade: string;
  data: string;
  /** Nulo quando só a data e a duração importam. */
  hora: string | null;
  segundosLiquidos: number;
  segundosPausados: number;
};

export async function salvarSessao(d: DadosSessao) {
  return chamarBanco("salvar_sessao", {
    p_id: d.id,
    p_disciplina: d.disciplinaId,
    p_atividade: d.atividade,
    p_topico: d.topicoId,
    p_data: d.data,
    p_hora: d.hora,
    p_segundos_liquidos: d.segundosLiquidos,
    p_segundos_pausados: d.segundosPausados,
  });
}

export async function excluirSessao(id: string) {
  return chamarBanco("excluir_sessao", { p_id: id });
}
