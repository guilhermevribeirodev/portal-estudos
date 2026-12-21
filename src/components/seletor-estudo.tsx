"use client";

import { ATIVIDADES, type Atividade } from "@/lib/atividades";
import { classeCampo } from "@/components/ui";

export type DisciplinaOpcao = {
  id: string;
  nome: string;
  bloco: "basicos" | "especificos";
  topicos: { id: string; titulo: string }[];
};

export type Escolha = { disciplinaId: string; topicoId: string; atividade: Atividade };

const BLOCOS = [
  { id: "basicos", rotulo: "Conhecimentos básicos" },
  { id: "especificos", rotulo: "Conhecimentos específicos" },
] as const;

/** Disciplina, tópico e atividade: usado no cronômetro e no Histórico. */
export function SeletorEstudo({
  disciplinas,
  valor,
  aoMudar,
}: {
  disciplinas: DisciplinaOpcao[];
  valor: Escolha;
  aoMudar: (escolha: Escolha) => void;
}) {
  const topicos = disciplinas.find((d) => d.id === valor.disciplinaId)?.topicos ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="min-w-0 space-y-1">
          <span className="text-sm font-medium text-slate-700">Disciplina</span>
          <select
            value={valor.disciplinaId}
            onChange={(e) => aoMudar({ ...valor, disciplinaId: e.target.value, topicoId: "" })}
            className={`${classeCampo} w-full`}
          >
            {BLOCOS.map((bloco) => (
              <optgroup key={bloco.id} label={bloco.rotulo}>
                {disciplinas
                  .filter((d) => d.bloco === bloco.id)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nome}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="min-w-0 space-y-1">
          <span className="text-sm font-medium text-slate-700">Tópico (opcional)</span>
          <select
            value={valor.topicoId}
            onChange={(e) => aoMudar({ ...valor, topicoId: e.target.value })}
            className={`${classeCampo} w-full`}
          >
            <option value="">Sem tópico específico</option>
            {topicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.titulo}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="space-y-1">
        <legend className="text-sm font-medium text-slate-700">Atividade</legend>
        <div className="flex flex-wrap gap-2">
          {ATIVIDADES.map((a) => (
            <button
              key={a.valor}
              type="button"
              aria-pressed={valor.atividade === a.valor}
              onClick={() => aoMudar({ ...valor, atividade: a.valor })}
              className={`rounded-full border px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                valor.atividade === a.valor
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {a.rotulo}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
