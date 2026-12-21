export const FUSO = "America/Sao_Paulo";

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** Dia da semana (0 = domingo) no fuso de Brasília, independente do fuso do servidor. */
export function diaDaSemanaLocal(data = new Date()): number {
  const nome = new Intl.DateTimeFormat("en-US", { timeZone: FUSO, weekday: "short" }).format(data);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(nome);
}

export function nomeDoDia(dia: number) {
  return DIAS[dia];
}

export function dataPorExtenso(data = new Date()) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "numeric", month: "long" }).format(data);
}

export function formatarMinutos(minutos: number) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

/** Dias inteiros entre hoje (Brasília) e uma data ISO (yyyy-mm-dd). */
export function diasAte(dataIso: string, agora = new Date()) {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(agora);
  return Math.round((Date.parse(dataIso) - Date.parse(hoje)) / 86_400_000);
}

/** Data de hoje no fuso de Brasília, no formato yyyy-mm-dd. */
export function hojeIso(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(agora);
}
