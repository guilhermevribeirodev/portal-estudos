export type Barra = { chave: string; rotulo: string; valor: number; alvo: number | null; texto: string; textoAlvo: string | null };

/** Barras horizontais; o traço marca onde cada uma deveria estar. */
export function BarrasComAlvo({ barras }: { barras: Barra[] }) {
  const maximo = Math.max(...barras.map((b) => Math.max(b.valor, b.alvo ?? 0)), 1);
  const largura = (valor: number) => `${(valor / maximo) * 100}%`;

  return (
    <ul className="space-y-3">
      {barras.map((b) => (
        <li key={b.chave} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_9rem] items-center gap-4 text-sm">
          <span className="text-slate-700">{b.rotulo}</span>
          <span className="relative h-5" aria-hidden>
            <span className="absolute inset-y-0 left-0 rounded-r bg-indigo-600" style={{ width: largura(b.valor) }} />
            {b.alvo !== null && b.alvo > 0 && (
              <span className="absolute -inset-y-1 w-0.5 bg-slate-900 ring-1 ring-white" style={{ left: `min(${largura(b.alvo)}, calc(100% - 2px))` }} />
            )}
          </span>
          <span className="tabular-nums text-slate-900">
            {b.texto}
            {b.textoAlvo && <span className="text-slate-500"> · {b.textoAlvo}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
