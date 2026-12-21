"use client";

import { useState, useTransition } from "react";
import { concluirTopico } from "@/app/(app)/roadmap/actions";
import { AvaliarRevisao } from "@/components/hoje/avaliar-revisao";
import { Mensagem, classeBotao, classeBotaoSecundario, classeBotaoTexto } from "@/components/ui";
import { formatarDuracao, type SessaoEncerrada } from "@/lib/tempo";

/** Aparece ao finalizar: confirma o tempo e pergunta o que o ciclo de revisões precisa saber. */
export function PainelSessaoEncerrada({ sessao, aoFechar }: { sessao: SessaoEncerrada; aoFechar: () => void }) {
  const [erro, setErro] = useState<string>();
  const [concluido, setConcluido] = useState(false);
  const [enviando, iniciar] = useTransition();
  const emEstudo = sessao.topico_status === "em_estudo";
  const podeConcluir = emEstudo && sessao.tem_teoria && sessao.tem_questoes && !concluido;

  return (
    <section aria-label="Sessão registrada" className="rounded-2xl border border-indigo-200 bg-indigo-50 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p role="status" className="text-base font-semibold text-slate-900">
            Sessão registrada: {formatarDuracao(sessao.segundos_liquidos)} de estudo
          </p>
          {sessao.topico && <p className="mt-1 text-sm text-slate-600">{sessao.topico}</p>}
        </div>
        <button type="button" onClick={aoFechar} className={classeBotaoTexto}>
          Fechar
        </button>
      </div>

      {sessao.revisao_id && (
        <div className="mt-4 space-y-2">
          <p className="text-sm font-medium text-slate-800">Como foi a revisão?</p>
          <AvaliarRevisao revisaoId={sessao.revisao_id} aoAvaliar={aoFechar} />
        </div>
      )}

      {podeConcluir && (
        <div className="mt-4 space-y-2">
          <p className="text-sm font-medium text-slate-800">Concluiu o estudo deste tópico?</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={enviando}
              onClick={() =>
                iniciar(async () => {
                  const r = await concluirTopico(sessao.topico_id!);
                  setErro(r.erro);
                  setConcluido(!r.erro);
                })
              }
              className={classeBotao}
            >
              Sim, agendar revisões
            </button>
            <button type="button" onClick={aoFechar} className={classeBotaoSecundario}>
              Ainda não
            </button>
          </div>
        </div>
      )}
      {concluido && (
        <p className="mt-4 text-sm text-slate-700">Tópico estudado. As revisões foram agendadas para daqui a 1, 7 e 30 dias.</p>
      )}
      {emEstudo && !sessao.tem_questoes && (
        <p className="mt-3 text-sm text-slate-600">Para concluir este tópico, falta uma sessão de questões.</p>
      )}
      {emEstudo && sessao.tem_questoes && !sessao.tem_teoria && (
        <p className="mt-3 text-sm text-slate-600">Para concluir este tópico, falta uma sessão de teoria ou de lei seca.</p>
      )}
      <Mensagem erro={erro} />
    </section>
  );
}
