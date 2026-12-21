"use client";

import { useActionState, useTransition, useState } from "react";
import {
  ativarConcurso,
  importarRoadmapJson,
  importarRoadmapPadrao,
  salvarConcurso,
  salvarDisponibilidade,
} from "./actions";
import type { Resultado } from "@/lib/acoes";
import { Mensagem, classeBotao, classeBotaoSecundario, classeCampo } from "@/components/ui";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0]; // segunda primeiro

export function FormDisponibilidade({ minutos }: { minutos: number[] }) {
  const [estado, acao, salvando] = useActionState<Resultado, FormData>(salvarDisponibilidade, {});
  const total = minutos.reduce((a, b) => a + b, 0);

  return (
    <form action={acao} className="space-y-4">
      <div className="grid grid-cols-7 gap-3">
        {ORDEM_DIAS.map((dia) => (
          <label key={dia} className="space-y-1">
            <span className="block text-xs font-medium text-slate-600">{DIAS[dia]}</span>
            <div className="flex items-center gap-1">
              <input
                name={`dia_${dia}`}
                type="number"
                min={0}
                max={24}
                step={0.25}
                defaultValue={minutos[dia] / 60}
                className={`${classeCampo} w-full`}
              />
              <span className="text-xs text-slate-500">h</span>
            </div>
          </label>
        ))}
      </div>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={salvando} className={classeBotao}>
          {salvando ? "Salvando…" : "Salvar disponibilidade"}
        </button>
        <span className="text-sm text-slate-500">Total atual: {(total / 60).toLocaleString("pt-BR")}h por semana</span>
        <Mensagem {...estado} />
      </div>
    </form>
  );
}

type DisciplinaResumo = { id: string; nome: string; bloco: string; peso: number; topicos: number };

export function FormConcurso({
  concurso,
  disciplinas,
}: {
  concurso: { id: string; data_prova: string | null };
  disciplinas: DisciplinaResumo[];
}) {
  const [estado, acao, salvando] = useActionState<Resultado, FormData>(salvarConcurso, {});

  return (
    <form action={acao} className="space-y-5">
      <input type="hidden" name="concurso_id" value={concurso.id} />
      <label className="block space-y-1">
        <span className="text-sm font-medium text-slate-700">Data da prova</span>
        <input name="data_prova" type="date" defaultValue={concurso.data_prova ?? ""} className={`${classeCampo} block`} />
      </label>

      <div>
        <p className="text-sm font-medium text-slate-700">Pesos das disciplinas</p>
        <p className="text-xs text-slate-500">
          O peso define a fatia do tempo total que cada disciplina deve receber. Use 1 como referência.
        </p>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="py-2 font-medium">Disciplina</th>
              <th className="py-2 font-medium">Bloco</th>
              <th className="py-2 font-medium">Tópicos</th>
              <th className="py-2 font-medium">Peso</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {disciplinas.map((d) => (
              <tr key={d.id}>
                <td className="py-2 pr-4 text-slate-800">{d.nome}</td>
                <td className="py-2 pr-4 text-slate-500">{d.bloco === "basicos" ? "Básicos" : "Específicos"}</td>
                <td className="py-2 pr-4 text-slate-500">{d.topicos}</td>
                <td className="py-2">
                  <input
                    name={`peso_${d.id}`}
                    type="number"
                    min={0.25}
                    max={10}
                    step={0.25}
                    defaultValue={d.peso}
                    className={`${classeCampo} w-24`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-4">
        <button type="submit" disabled={salvando} className={classeBotao}>
          {salvando ? "Salvando…" : "Salvar concurso"}
        </button>
        <Mensagem {...estado} />
      </div>
    </form>
  );
}

export function ImportarRoadmap({ temConcurso }: { temConcurso: boolean }) {
  const [estadoPadrao, setEstadoPadrao] = useState<Resultado>({});
  const [importandoPadrao, iniciar] = useTransition();
  const [estadoArquivo, acaoArquivo, importandoArquivo] = useActionState<Resultado, FormData>(importarRoadmapJson, {});

  return (
    <div className="space-y-6">
      {!temConcurso && (
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            disabled={importandoPadrao}
            onClick={() => iniciar(async () => setEstadoPadrao(await importarRoadmapPadrao()))}
            className={classeBotao}
          >
            {importandoPadrao ? "Importando…" : "Importar ANPD 2026 · Cargo 1 (10 disciplinas, 103 tópicos)"}
          </button>
          <Mensagem {...estadoPadrao} />
        </div>
      )}

      <form action={acaoArquivo} className="space-y-2">
        <p className="text-sm font-medium text-slate-700">
          {temConcurso ? "Importar outro concurso (arquivo JSON)" : "Ou importe um arquivo JSON próprio"}
        </p>
        {temConcurso && (
          <p className="text-xs text-slate-500">
            O concurso importado passa a ser o ativo. O atual e o histórico de estudos dele continuam guardados.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <input name="arquivo" type="file" accept="application/json,.json" className="text-sm text-slate-600" />
          <button type="submit" disabled={importandoArquivo} className={classeBotaoSecundario}>
            {importandoArquivo ? "Importando…" : "Importar arquivo"}
          </button>
          <Mensagem {...estadoArquivo} />
        </div>
      </form>
    </div>
  );
}

export function OutrosConcursos({ concursos }: { concursos: { id: string; nome: string; cargo: string | null }[] }) {
  const [erro, setErro] = useState<string>();
  const [ativando, iniciar] = useTransition();

  return (
    <div className="space-y-3">
      <ul className="divide-y divide-slate-100">
        {concursos.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-4 py-3 text-sm">
            <span className="text-slate-800">{[c.nome, c.cargo].filter(Boolean).join(" · ")}</span>
            <button
              type="button"
              disabled={ativando}
              onClick={() => iniciar(async () => setErro((await ativarConcurso(c.id)).erro))}
              className={classeBotaoSecundario}
            >
              Tornar ativo
            </button>
          </li>
        ))}
      </ul>
      <Mensagem erro={erro} />
    </div>
  );
}
