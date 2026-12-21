import { ehDataIso, inicioDaSemana, inicioDoMes, somarDias } from "./datas.ts";

export const PERIODOS = [
  { valor: "hoje", rotulo: "Hoje" },
  { valor: "semana", rotulo: "Esta semana" },
  { valor: "mes", rotulo: "Este mês" },
  { valor: "30dias", rotulo: "Últimos 30 dias" },
  { valor: "tudo", rotulo: "Desde o início" },
  { valor: "personalizado", rotulo: "Escolher datas" },
] as const;

export type PeriodoId = (typeof PERIODOS)[number]["valor"];
export type Periodo = { id: PeriodoId; inicio: string; fim: string };
export type Parametros = Record<string, string | string[] | undefined>;

export const INICIO_DOS_TEMPOS = "2000-01-01";

/** Lê o período da URL. Valores inválidos caem no padrão, e datas invertidas são trocadas. */
export function lerPeriodo(params: Parametros, hoje: string, padrao: PeriodoId): Periodo {
  const id = PERIODOS.find((p) => p.valor === params.periodo)?.valor ?? padrao;
  switch (id) {
    case "hoje":
      return { id, inicio: hoje, fim: hoje };
    case "semana":
      return { id, inicio: inicioDaSemana(hoje), fim: hoje };
    case "mes":
      return { id, inicio: inicioDoMes(hoje), fim: hoje };
    case "30dias":
      return { id, inicio: somarDias(hoje, -29), fim: hoje };
    case "tudo":
      return { id, inicio: INICIO_DOS_TEMPOS, fim: hoje };
    case "personalizado": {
      const de = ehDataIso(params.de) ? params.de : inicioDoMes(hoje);
      const ate = ehDataIso(params.ate) ? params.ate : hoje;
      return de <= ate ? { id, inicio: de, fim: ate } : { id, inicio: ate, fim: de };
    }
  }
}

/** Devolve o parâmetro só se for uma das opções conhecidas. */
export function lerOpcao<T extends string>(valor: string | string[] | undefined, opcoes: readonly T[]): T | null {
  return opcoes.find((o) => o === valor) ?? null;
}
