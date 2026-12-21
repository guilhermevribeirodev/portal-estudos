import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { EstadoCronometro } from "@/lib/tempo";

/** Última migration de que o app precisa (ver versao_esquema() no banco). */
export const VERSAO_ESQUEMA = 3;

export type StatusTopico = "nao_iniciado" | "em_estudo" | "estudado" | "em_revisao" | "dominado";

export type Topico = {
  id: string;
  disciplina_id: string;
  titulo: string;
  status: StatusTopico;
  estudado_em: string | null;
  dominado_em: string | null;
  segundos_liquidos: number;
  tem_teoria: boolean;
  tem_questoes: boolean;
  proxima_revisao: string | null;
};

export type Disciplina = {
  id: string;
  nome: string;
  bloco: "basicos" | "especificos";
  peso: number;
  topicos: Topico[];
};

export type Concurso = {
  id: string;
  nome: string;
  cargo: string | null;
  banca: string | null;
  data_prova: string | null;
  ativo: boolean;
  created_at: string;
};

export type SessaoRegistrada = {
  id: string;
  disciplina_id: string;
  disciplina: string;
  topico_id: string | null;
  topico: string | null;
  atividade: string;
  inicio: string;
  fim: string;
  dia: string;
  segundos_brutos: number;
  segundos_liquidos: number;
  manual: boolean;
  horario_informado: boolean;
  editada_em: string | null;
};

export type Revisao = {
  id: string;
  topico_id: string;
  topico: string;
  disciplina_id: string;
  disciplina: string;
  numero: number;
  extra: boolean;
  agendada_para: string;
  falta_avaliar: boolean;
};

export type TempoDisciplina = {
  disciplina_id: string;
  segundos_total: number;
  segundos_hoje: number;
  estudou_ontem: boolean;
};

type Horas = { liquidos: number; brutos: number };
export type Relatorio = Horas & {
  sessoes: number;
  por_dia: (Horas & { dia: string })[];
  por_disciplina: (Horas & { disciplina_id: string })[];
  por_atividade: (Horas & { atividade: string })[];
};

type Resposta = { data: unknown; error: { message: string } | null };

function extrair<T>({ data, error }: Resposta): T {
  if (error) throw new Error(error.message);
  return data as T;
}

/** Falso quando ainda falta rodar alguma migration no Supabase. */
export async function bancoAtualizado() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("versao_esquema");
  if (error?.code === "PGRST202") return false; // a função ainda não existe
  if (error) throw new Error(error.message);
  return Number(data) >= VERSAO_ESQUEMA;
}

export async function buscarConcursos() {
  const supabase = await createClient();
  return extrair<Concurso[]>(
    await supabase
      .from("concursos")
      .select("id, nome, cargo, banca, data_prova, ativo, created_at")
      .order("created_at", { ascending: false }),
  );
}

/** Compartilhada entre o menu e a tela numa mesma requisição. */
export const buscarConcursoAtivo = cache(async () => (await buscarConcursos()).find((c) => c.ativo) ?? null);

export async function buscarDisciplinas(concursoId: string): Promise<Disciplina[]> {
  const supabase = await createClient();
  const [disciplinas, topicos] = await Promise.all([
    supabase.from("disciplinas").select("id, nome, bloco, peso").eq("concurso_id", concursoId).order("ordem"),
    supabase
      .from("vw_topicos")
      .select(
        "id, disciplina_id, titulo, status, estudado_em, dominado_em, segundos_liquidos, tem_teoria, tem_questoes, proxima_revisao",
      )
      .eq("concurso_id", concursoId)
      .order("ordem"),
  ]);
  const porDisciplina = Map.groupBy(extrair<Topico[]>(topicos), (t) => t.disciplina_id);
  return extrair<Omit<Disciplina, "topicos">[]>(disciplinas).map((d) => ({
    ...d,
    peso: Number(d.peso),
    topicos: porDisciplina.get(d.id) ?? [],
  }));
}

/** Minutos disponíveis por dia da semana (índice 0 = domingo). */
export async function buscarDisponibilidade() {
  const supabase = await createClient();
  const linhas = extrair<{ dia_semana: number; minutos: number }[]>(
    await supabase.from("disponibilidade").select("dia_semana, minutos"),
  );
  const minutos = [0, 0, 0, 0, 0, 0, 0];
  for (const l of linhas) minutos[l.dia_semana] = l.minutos;
  return minutos;
}

export async function buscarSessaoAtual() {
  const supabase = await createClient();
  return extrair<EstadoCronometro>(await supabase.rpc("sessao_atual"));
}

/** Segundos líquidos de hoje, da semana e do mês. */
export async function buscarResumoHoras() {
  const supabase = await createClient();
  return extrair<{ hoje: number; semana: number; mes: number }>(await supabase.rpc("resumo_horas"));
}

export async function buscarTempoPorDisciplina() {
  const supabase = await createClient();
  const linhas = extrair<TempoDisciplina[]>(await supabase.rpc("tempo_por_disciplina"));
  return new Map(linhas.map((l) => [l.disciplina_id, l]));
}

/** Revisões que já chegaram na data, da mais antiga para a mais nova. */
export async function buscarRevisoesDevidas(concursoId: string, hoje: string) {
  const supabase = await createClient();
  return extrair<Revisao[]>(
    await supabase
      .from("vw_proximas_revisoes")
      .select("id, topico_id, topico, disciplina_id, disciplina, numero, extra, agendada_para, falta_avaliar")
      .eq("concurso_id", concursoId)
      .lte("agendada_para", hoje)
      .order("agendada_para"),
  );
}

export const LIMITE_SESSOES = 300;

export async function buscarSessoes(filtro: {
  concursoId: string;
  inicio: string;
  fim: string;
  disciplina: string | null;
}) {
  const supabase = await createClient();
  let consulta = supabase
    .from("vw_sessoes_finalizadas")
    .select(
      "id, disciplina_id, disciplina, topico_id, topico, atividade, inicio, fim, dia, segundos_brutos, segundos_liquidos, manual, horario_informado, editada_em",
    )
    .eq("concurso_id", filtro.concursoId)
    .gte("dia", filtro.inicio)
    .lte("dia", filtro.fim);
  if (filtro.disciplina) consulta = consulta.eq("disciplina_id", filtro.disciplina);
  return extrair<SessaoRegistrada[]>(await consulta.order("inicio", { ascending: false }).limit(LIMITE_SESSOES));
}

export async function buscarRelatorio(filtro: {
  inicio: string;
  fim: string;
  disciplina: string | null;
  atividade: string | null;
}) {
  const supabase = await createClient();
  return extrair<Relatorio>(
    await supabase.rpc("relatorio_horas", {
      p_inicio: filtro.inicio,
      p_fim: filtro.fim,
      p_disciplina: filtro.disciplina,
      p_atividade: filtro.atividade,
    }),
  );
}
