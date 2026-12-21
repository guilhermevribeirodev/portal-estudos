export const FUSO = "America/Sao_Paulo";

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/**
 * Datas de calendário circulam como texto ISO (yyyy-mm-dd), sempre no dia de Brasília.
 * As contas usam UTC só como régua: um dia tem exatamente 24h e o fuso do servidor não interfere.
 */

/** Dia de Brasília (yyyy-mm-dd) de um instante; sem argumento, hoje. */
export function hojeIso(instante: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(instante);
}

/** Horário de Brasília (HH:MM) de um instante. */
export function horaLocal(instante: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(
    new Date(instante),
  );
}

export function somarDias(iso: string, dias: number) {
  return new Date(Date.parse(iso) + dias * 86_400_000).toISOString().slice(0, 10);
}

/** Dias inteiros de `de` até `ate` (negativo se já passou). */
export function diasEntre(de: string, ate: string) {
  return Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);
}

/** 0 = domingo … 6 = sábado. */
export function diaDaSemana(iso: string) {
  return new Date(iso).getUTCDay();
}

/** Segunda-feira da semana de `iso`. */
export function inicioDaSemana(iso: string) {
  return somarDias(iso, -((diaDaSemana(iso) + 6) % 7));
}

export function inicioDoMes(iso: string) {
  return `${iso.slice(0, 8)}01`;
}

export function ehDataIso(valor: unknown): valor is string {
  return typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor) && !Number.isNaN(Date.parse(valor));
}

/** "21/12" */
export function dataCurta(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

/** "segunda-feira, 21 de dezembro" */
export function dataPorExtenso(iso: string) {
  const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(iso));
  return `${DIAS[diaDaSemana(iso)]}, ${dia}`;
}

/** "hoje", "amanhã", "ontem", "há 3 dias" ou "28/12" */
export function dataRelativa(iso: string, hoje: string) {
  const dias = diasEntre(hoje, iso);
  if (dias === 0) return "hoje";
  if (dias === 1) return "amanhã";
  if (dias === -1) return "ontem";
  return dias < 0 ? `há ${-dias} dias` : dataCurta(iso);
}
