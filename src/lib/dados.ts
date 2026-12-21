import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { EstadoCronometro } from "@/lib/tempo";

export type Topico = { id: string; titulo: string; ordem: number; status: string };
export type Disciplina = {
  id: string;
  nome: string;
  bloco: "basicos" | "especificos";
  peso: number;
  ordem: number;
  topicos: Topico[];
};
export type Concurso = {
  id: string;
  nome: string;
  cargo: string | null;
  banca: string | null;
  data_prova: string | null;
};

export async function buscarConcursoAtivo() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("concursos")
    .select("id, nome, cargo, banca, data_prova")
    .eq("ativo", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as Concurso | null;
}

export async function buscarDisciplinas(concursoId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("disciplinas")
    .select("id, nome, bloco, peso, ordem, topicos (id, titulo, ordem, status)")
    .eq("concurso_id", concursoId)
    .order("ordem")
    .order("ordem", { referencedTable: "topicos" });
  if (error) throw new Error(error.message);
  return (data ?? []).map((d) => ({ ...d, peso: Number(d.peso) })) as Disciplina[];
}

/** Minutos disponíveis por dia da semana (índice 0 = domingo). */
export async function buscarDisponibilidade() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("disponibilidade").select("dia_semana, minutos");
  if (error) throw new Error(error.message);
  const minutos = [0, 0, 0, 0, 0, 0, 0];
  for (const linha of data ?? []) minutos[linha.dia_semana] = linha.minutos;
  return minutos;
}

/** Segundos líquidos já finalizados num dia (yyyy-mm-dd, horário de Brasília). */
export async function buscarSegundosDoDia(dia: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vw_sessoes_finalizadas")
    .select("segundos_liquidos")
    .eq("dia", dia);
  if (error) throw new Error(error.message);
  return (data ?? []).reduce((soma, s) => soma + (s.segundos_liquidos ?? 0), 0);
}

export async function buscarSessaoAtual() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sessao_atual");
  if (error) throw new Error(error.message);
  return data as EstadoCronometro;
}
