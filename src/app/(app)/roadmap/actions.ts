"use server";

import { chamarBanco } from "@/lib/acoes";

export async function concluirTopico(topicoId: string) {
  return chamarBanco("concluir_topico", { p_topico: topicoId });
}

export async function reabrirTopico(topicoId: string) {
  return chamarBanco("reabrir_topico", { p_topico: topicoId });
}

export async function avaliarRevisao(revisaoId: string, avaliacao: "nao_sei" | "parcial" | "domino") {
  return chamarBanco("avaliar_revisao", { p_revisao: revisaoId, p_avaliacao: avaliacao });
}
