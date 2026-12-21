import "server-only";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type Resultado = { ok?: string; erro?: string };

/** Todas as telas dependem dos mesmos dados: uma gravação atualiza todas. */
export function atualizarTelas() {
  revalidatePath("/", "layout");
}

/** Chama uma função de escrita do banco. As validações e o RLS ficam lá; aqui só se repassa a mensagem. */
export async function chamarBanco(funcao: string, argumentos: Record<string, unknown>): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(funcao, argumentos);
  if (error) return { erro: error.message };
  atualizarTelas();
  return {};
}
