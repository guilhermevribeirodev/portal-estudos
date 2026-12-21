"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { classeCampo } from "@/components/ui";
import { PERIODOS, type Periodo } from "@/lib/periodos";

type Filtro = { nome: string; rotulo: string; valor: string; opcoes: { valor: string; rotulo: string }[] };

/** Filtros guardados na URL: sobrevivem ao recarregar, e o botão Voltar desfaz a última escolha. */
export function Filtros({ periodo, filtros }: { periodo: Periodo; filtros: Filtro[] }) {
  const router = useRouter();
  const caminho = usePathname();
  const [carregando, iniciar] = useTransition();

  function mudar(nome: string, valor: string) {
    const params = new URLSearchParams({ periodo: periodo.id });
    if (periodo.id === "personalizado" || (nome === "periodo" && valor === "personalizado")) {
      params.set("de", periodo.inicio);
      params.set("ate", periodo.fim);
    }
    for (const f of filtros) if (f.valor) params.set(f.nome, f.valor);
    if (valor) params.set(nome, valor);
    else params.delete(nome);
    iniciar(() => router.push(`${caminho}?${params}`, { scroll: false }));
  }

  const seletor = (f: Filtro) => (
    <label key={f.nome} className="space-y-1">
      <span className="block text-xs font-medium text-slate-600">{f.rotulo}</span>
      <select value={f.valor} onChange={(e) => mudar(f.nome, e.target.value)} className={`${classeCampo} max-w-72`}>
        {f.opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div role="group" aria-label="Filtros" aria-busy={carregando} className="flex flex-wrap items-end gap-3">
      {seletor({ nome: "periodo", rotulo: "Período", valor: periodo.id, opcoes: [...PERIODOS] })}
      {periodo.id === "personalizado" &&
        (["de", "ate"] as const).map((nome) => (
          <label key={nome} className="space-y-1">
            <span className="block text-xs font-medium text-slate-600">{nome === "de" ? "De" : "Até"}</span>
            <input
              // Só aplica ao sair do campo: digitar o ano passa por datas incompletas.
              key={nome === "de" ? periodo.inicio : periodo.fim}
              type="date"
              defaultValue={nome === "de" ? periodo.inicio : periodo.fim}
              onBlur={(e) => {
                const atual = nome === "de" ? periodo.inicio : periodo.fim;
                if (e.target.value && e.target.value !== atual) mudar(nome, e.target.value);
              }}
              className={classeCampo}
            />
          </label>
        ))}
      {filtros.map(seletor)}
      {carregando && <span className="pb-2 text-sm text-slate-500">Atualizando…</span>}
    </div>
  );
}
