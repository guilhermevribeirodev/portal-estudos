/** Estado de uma sessão em andamento, como devolvido por sessao_atual() no banco. */
export type SessaoEmAndamento = {
  id: string;
  disciplina_id: string;
  disciplina: string;
  topico_id: string | null;
  topico: string | null;
  atividade: string;
  status: "ativa" | "pausada";
  inicio: string;
  segundos_pausados: number;
  pausa_aberta_desde: string | null;
};

export type EstadoCronometro = { agora: string; sessao: SessaoEmAndamento | null };

/**
 * Tempos da sessão em segundos, calculados só a partir dos horários gravados no banco.
 * `agoraMs` deve ser o relógio do servidor (Date.now() + diferença medida), não o do navegador puro.
 */
export function calcularTempos(sessao: SessaoEmAndamento, agoraMs: number) {
  const bruto = Math.max(0, Math.floor((agoraMs - Date.parse(sessao.inicio)) / 1000));
  const pausaAberta = sessao.pausa_aberta_desde
    ? Math.max(0, Math.floor((agoraMs - Date.parse(sessao.pausa_aberta_desde)) / 1000))
    : 0;
  const liquido = Math.max(0, bruto - sessao.segundos_pausados - pausaAberta);
  return { bruto, liquido };
}

/** 3725 → "1:02:05" */
export function formatarRelogio(segundos: number) {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = segundos % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** 3900 → "1h05", 300 → "5min", 45 → "<1min", 0 → "0h" */
export function formatarDuracao(segundos: number) {
  if (segundos > 0 && segundos < 60) return "<1min";
  const totalMin = Math.floor(segundos / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return m === 0 ? "0h" : `${m}min`;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

/** O que o banco devolve ao encerrar uma sessão: o tempo e o que ainda falta perguntar. */
export type SessaoEncerrada = {
  id: string;
  atividade: string;
  segundos_brutos: number;
  segundos_liquidos: number;
  topico_id: string | null;
  topico: string | null;
  topico_status: string | null;
  tem_teoria: boolean;
  tem_questoes: boolean;
  revisao_id: string | null;
};
