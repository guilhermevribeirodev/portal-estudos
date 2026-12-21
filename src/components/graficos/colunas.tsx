import { formatarDuracao } from "@/lib/tempo";

export type Coluna = { chave: string; rotulo: string; titulo: string; segundos: number; previsto: number | null };

const PASSOS_HORAS = [0.25, 0.5, 1, 2, 5, 10, 20, 50, 100];

/** Topo e intervalo do eixo em horas redondas, com até 5 linhas. */
function escala(maximoSegundos: number) {
  const horas = Math.max(maximoSegundos / 3600, 1);
  const passo = PASSOS_HORAS.find((p) => horas / p <= 4) ?? 100;
  return { topo: Math.ceil(horas / passo) * passo, passo };
}

/** Horas por dia ou semana, com o tempo previsto como um traço sobre cada coluna. */
export function GraficoColunas({ colunas }: { colunas: Coluna[] }) {
  const { topo, passo } = escala(Math.max(...colunas.map((c) => Math.max(c.segundos, c.previsto ?? 0))));
  const linhas = Array.from({ length: Math.round(topo / passo) + 1 }, (_, i) => i * passo);
  const altura = (segundos: number) => `${(segundos / 3600 / topo) * 100}%`;
  const saltoRotulo = Math.ceil(colunas.length / 16);

  return (
    <div className="grid grid-cols-[2.5rem_1fr] gap-x-2">
      <div className="relative h-56 text-xs tabular-nums text-slate-500" aria-hidden>
        {linhas.map((h) => (
          <span key={h} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(h / topo) * 100}%` }}>
            {formatarDuracao(h * 3600)}
          </span>
        ))}
      </div>
      <div className="relative h-56">
        {linhas.map((h) => (
          <div key={h} className="absolute inset-x-0 border-t border-slate-100" style={{ bottom: `${(h / topo) * 100}%` }} />
        ))}
        <ul className="absolute inset-0 flex">
          {colunas.map((c, i) => (
            <li
              key={c.chave}
              tabIndex={0}
              aria-label={`${c.titulo}: ${formatarDuracao(c.segundos)}${c.previsto !== null ? `, previsto ${formatarDuracao(c.previsto)}` : ""}`}
              className="group relative flex flex-1 items-end justify-center outline-none hover:bg-slate-50 focus-visible:bg-slate-100"
            >
              {c.segundos > 0 && (
                <div className="w-[70%] max-w-6 rounded-t bg-indigo-600" style={{ height: altura(c.segundos) }} />
              )}
              {c.previsto !== null && c.previsto > 0 && (
                <div
                  className="absolute h-0.5 w-[90%] max-w-9 bg-slate-900 ring-1 ring-white"
                  style={{ bottom: altura(c.previsto) }}
                />
              )}
              <div
                aria-hidden
                className={`pointer-events-none absolute top-0 z-10 hidden whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg group-hover:block group-focus-visible:block ${
                  i < colunas.length / 4 ? "left-0" : i > (colunas.length * 3) / 4 ? "right-0" : ""
                }`}
              >
                <p className="font-medium">{c.titulo}</p>
                <p>Feito: {formatarDuracao(c.segundos)}</p>
                {c.previsto !== null && <p>Previsto: {formatarDuracao(c.previsto)}</p>}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div />
      <div className="flex border-t border-slate-300 pt-1 text-xs text-slate-500" aria-hidden>
        {colunas.map((c, i) => (
          <span key={c.chave} className="flex w-0 flex-1 justify-center whitespace-nowrap">
            {i % saltoRotulo === 0 ? c.rotulo : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
