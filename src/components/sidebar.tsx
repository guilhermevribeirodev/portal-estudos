"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { sair } from "@/app/login/actions";

const ITENS = [
  { href: "/", rotulo: "Hoje" },
  { href: "/roadmap", rotulo: "Roadmap" },
  { href: "/relatorios", rotulo: "Relatórios" },
  { href: "/historico", rotulo: "Histórico" },
  { href: "/configuracoes", rotulo: "Configurações" },
];

export function Sidebar({ usuario, concurso }: { usuario: ReactNode; concurso: ReactNode }) {
  const caminho = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="px-6 py-6">
        <p className="text-base font-semibold text-slate-900">Portal de Estudos</p>
        {concurso}
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {ITENS.map(({ href, rotulo }) => {
          const ativo = href === "/" ? caminho === "/" : caminho.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={ativo ? "page" : undefined}
              className={`block rounded-lg px-3 py-2 text-sm font-medium ${
                ativo ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {rotulo}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 px-6 py-4">
        {usuario}
        <form action={sair}>
          <button type="submit" className="mt-1 text-xs font-medium text-slate-600 hover:text-slate-900">
            Sair
          </button>
        </form>
      </div>
    </aside>
  );
}
