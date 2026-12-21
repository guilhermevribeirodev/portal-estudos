import { dataCurta } from "@/lib/datas";

export type Ponto = { dia: string; estudados: number; dominados: number };

const SERIES = [
  { chave: "estudados", rotulo: "Estudados", cor: "#4f39f6" },
  { chave: "dominados", rotulo: "Dominados", cor: "#0d9488" },
] as const;

/** Total acumulado de tópicos, dia a dia. */
export function GraficoEvolucao({ pontos }: { pontos: Ponto[] }) {
  const maior = Math.max(...pontos.map((p) => p.estudados), 4);
  const topo = Math.ceil(maior / 4) * 4;
  const x = (i: number) => (pontos.length === 1 ? 50 : (i / (pontos.length - 1)) * 100);
  const y = (valor: number) => 100 - (valor / topo) * 100;
  const ultimo = pontos[pontos.length - 1];

  return (
    <div>
      <p className="mb-4 flex gap-4 text-xs text-slate-600">
        {SERIES.map((s) => (
          <span key={s.chave} className="flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-3" style={{ background: s.cor }} />
            {s.rotulo}: {ultimo[s.chave]}
          </span>
        ))}
      </p>
      <div className="grid grid-cols-[2.5rem_1fr] gap-x-2">
        <div className="relative h-44 text-xs tabular-nums text-slate-500" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="absolute right-0 translate-y-1/2" style={{ bottom: `${i * 25}%` }}>
              {(topo / 4) * i}
            </span>
          ))}
        </div>
        <div className="relative h-44">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="absolute inset-x-0 border-t border-slate-100" style={{ bottom: `${i * 25}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
            {SERIES.map((s) => (
              <polyline
                key={s.chave}
                points={pontos.map((p, i) => `${x(i)},${y(p[s.chave])}`).join(" ")}
                fill="none"
                stroke={s.cor}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {SERIES.map((s) => (
            <span
              key={s.chave}
              aria-hidden
              className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
              style={{ left: `${x(pontos.length - 1)}%`, top: `${y(ultimo[s.chave])}%`, background: s.cor }}
            />
          ))}
          <ul className="absolute inset-0 flex">
            {pontos.map((p, i) => (
              <li
                key={p.dia}
                tabIndex={0}
                aria-label={`${dataCurta(p.dia)}: ${p.estudados} estudados, ${p.dominados} dominados`}
                className="group relative flex-1 outline-none hover:bg-slate-900/5 focus-visible:bg-slate-900/5"
              >
                <div
                  aria-hidden
                  className={`pointer-events-none absolute top-0 z-10 hidden whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg group-hover:block group-focus-visible:block ${
                    i < pontos.length / 2 ? "left-0" : "right-0"
                  }`}
                >
                  <p className="font-medium">{dataCurta(p.dia)}</p>
                  <p>{p.estudados} estudados</p>
                  <p>{p.dominados} dominados</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div />
        <div className="flex justify-between border-t border-slate-300 pt-1 text-xs text-slate-500" aria-hidden>
          <span>{dataCurta(pontos[0].dia)}</span>
          {pontos.length > 1 && <span>{dataCurta(ultimo.dia)}</span>}
        </div>
      </div>
    </div>
  );
}
