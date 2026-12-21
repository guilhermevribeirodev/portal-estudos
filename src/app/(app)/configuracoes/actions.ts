"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import roadmapPadrao from "@/data/roadmap-anpd-cargo1.json";

export type Resultado = { ok?: string; erro?: string };

function atualizarTudo() {
  // Recarrega todas as telas (Hoje, Roadmap etc.) que dependem desses dados.
  revalidatePath("/", "layout");
}

export async function salvarDisponibilidade(_: Resultado, form: FormData): Promise<Resultado> {
  const linhas = [];
  for (let dia = 0; dia <= 6; dia++) {
    const horas = Number(String(form.get(`dia_${dia}`) ?? "0").replace(",", "."));
    if (!Number.isFinite(horas) || horas < 0 || horas > 24) {
      return { erro: "Use valores entre 0 e 24 horas." };
    }
    linhas.push({ dia_semana: dia, minutos: Math.round(horas * 60) });
  }
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { erro: "Sessão expirada. Entre novamente." };

  const { error } = await supabase
    .from("disponibilidade")
    .upsert(linhas.map((l) => ({ ...l, user_id: userId })), { onConflict: "user_id,dia_semana" });
  if (error) return { erro: error.message };
  atualizarTudo();
  return { ok: "Disponibilidade salva." };
}

export async function salvarConcurso(_: Resultado, form: FormData): Promise<Resultado> {
  const concursoId = String(form.get("concurso_id") ?? "");
  const dataProva = String(form.get("data_prova") ?? "") || null;
  const supabase = await createClient();

  const { error } = await supabase.from("concursos").update({ data_prova: dataProva }).eq("id", concursoId);
  if (error) return { erro: error.message };

  for (const [chave, valor] of form.entries()) {
    if (!chave.startsWith("peso_")) continue;
    const peso = Number(String(valor).replace(",", "."));
    if (!Number.isFinite(peso) || peso <= 0 || peso > 10) {
      return { erro: "Os pesos devem ser números entre 0 e 10 (ex.: 1, 1.25, 1.5)." };
    }
    const { error: erroPeso } = await supabase
      .from("disciplinas")
      .update({ peso })
      .eq("id", chave.slice("peso_".length));
    if (erroPeso) return { erro: erroPeso.message };
  }
  atualizarTudo();
  return { ok: "Concurso atualizado." };
}

async function importar(dados: unknown): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("importar_roadmap", { dados });
  if (error) return { erro: error.message };
  atualizarTudo();
  return { ok: "Roadmap importado." };
}

export async function importarRoadmapPadrao(): Promise<Resultado> {
  return importar(roadmapPadrao);
}

export async function importarRoadmapJson(_: Resultado, form: FormData): Promise<Resultado> {
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha um arquivo .json." };
  if (arquivo.size > 1_000_000) return { erro: "Arquivo grande demais (máximo de 1 MB)." };
  try {
    return await importar(JSON.parse(await arquivo.text()));
  } catch {
    return { erro: "O arquivo não é um JSON válido." };
  }
}
