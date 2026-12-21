import type { ReactNode } from "react";

export function Secao({
  titulo,
  descricao,
  acao,
  children,
}: {
  titulo: string;
  descricao?: ReactNode;
  acao?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
          {descricao && <p className="mt-1 text-sm text-slate-500">{descricao}</p>}
        </div>
        {acao}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function Cartao({ rotulo, valor, children }: { rotulo: string; valor: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{rotulo}</p>
      <p className="mt-1 text-3xl font-semibold text-slate-900">{valor}</p>
      {children}
    </div>
  );
}

export function BarraProgresso({ percentual, rotulo }: { percentual: number; rotulo: string }) {
  const largura = Math.max(0, Math.min(100, percentual));
  return (
    <div
      role="progressbar"
      aria-label={rotulo}
      aria-valuenow={Math.round(largura)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 rounded-full bg-indigo-100"
    >
      <div className="h-2 rounded-full bg-indigo-600 transition-[width]" style={{ width: `${largura}%` }} />
    </div>
  );
}

export function Vazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8">
      <p className="text-base font-semibold text-slate-900">{titulo}</p>
      <div className="mt-1 text-sm text-slate-600">{children}</div>
    </div>
  );
}

export function Esqueleto({ alturas }: { alturas: string[] }) {
  return (
    <div className="space-y-6" aria-hidden>
      {alturas.map((altura, i) => (
        <div key={i} className={`${altura} animate-pulse rounded-2xl border border-slate-200 bg-white`} />
      ))}
    </div>
  );
}

export function Mensagem({ ok, erro }: { ok?: string | null; erro?: string | null }) {
  if (erro) return <p role="alert" className="text-sm text-red-600">{erro}</p>;
  if (ok) return <p role="status" className="text-sm text-emerald-700">{ok}</p>;
  return null;
}

const foco = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600";
const botao = `rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${foco}`;
export const classeBotao = `${botao} bg-indigo-600 text-white hover:bg-indigo-700`;
export const classeBotaoSecundario = `${botao} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
export const classeBotaoPerigo = `${botao} bg-red-600 text-white hover:bg-red-700`;
export const classeBotaoTexto = `rounded text-sm font-medium text-indigo-700 hover:underline disabled:cursor-not-allowed disabled:opacity-50 ${foco}`;
export const classeCampo =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
