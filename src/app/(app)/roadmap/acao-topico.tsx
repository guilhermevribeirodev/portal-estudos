"use client";

import { useState, useTransition } from "react";
import { Dialogo } from "@/components/dialogo";
import { Mensagem, classeBotao, classeBotaoSecundario, classeBotaoTexto } from "@/components/ui";
import type { Topico } from "@/lib/dados";
import { concluirTopico, reabrirTopico } from "./actions";

/** Concluir (quando já dá), o que falta para concluir, ou reabrir. */
export function AcaoTopico({ topico }: { topico: Topico }) {
  const [erro, setErro] = useState<string>();
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, iniciar] = useTransition();

  if (topico.status === "nao_iniciado") return null;

  if (topico.status === "em_estudo") {
    if (!topico.tem_questoes) return <span className="text-xs text-slate-500">Falta fazer questões</span>;
    if (!topico.tem_teoria) return <span className="text-xs text-slate-500">Falta teoria ou lei seca</span>;
    return (
      <>
        <button
          type="button"
          disabled={enviando}
          aria-label={`Concluir ${topico.titulo}`}
          onClick={() => iniciar(async () => setErro((await concluirTopico(topico.id)).erro))}
          className={classeBotaoTexto}
        >
          Concluir
        </button>
        <Mensagem erro={erro} />
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Reabrir ${topico.titulo}`}
        onClick={() => setConfirmando(true)}
        className={classeBotaoTexto}
      >
        Reabrir
      </button>
      {confirmando && (
        <Dialogo titulo="Reabrir este tópico?" aoFechar={() => setConfirmando(false)}>
          <p className="text-sm text-slate-600">
            “{topico.titulo}” volta para “em estudo” e as revisões agendadas são canceladas. As horas registradas
            continuam.
          </p>
          <Mensagem erro={erro} />
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={() => setConfirmando(false)} className={classeBotaoSecundario}>
              Cancelar
            </button>
            <button
              type="button"
              disabled={enviando}
              onClick={() =>
                iniciar(async () => {
                  const r = await reabrirTopico(topico.id);
                  setErro(r.erro);
                  if (!r.erro) setConfirmando(false);
                })
              }
              className={classeBotao}
            >
              Reabrir tópico
            </button>
          </div>
        </Dialogo>
      )}
    </>
  );
}
