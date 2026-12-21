import type { ReactNode } from "react";

export function Secao({ titulo, descricao, children }: { titulo: string; descricao?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
      {descricao && <p className="mt-1 text-sm text-slate-500">{descricao}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function Mensagem({ ok, erro }: { ok?: string; erro?: string }) {
  if (erro) return <p className="text-sm text-red-600">{erro}</p>;
  if (ok) return <p className="text-sm text-emerald-600">{ok}</p>;
  return null;
}

export const classeBotao =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50";
export const classeBotaoSecundario =
  "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
export const classeCampo =
  "rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
