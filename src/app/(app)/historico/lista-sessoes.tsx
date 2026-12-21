"use client";

import { useState, useTransition } from "react";
import { Dialogo } from "@/components/dialogo";
import type { DisciplinaOpcao } from "@/components/seletor-estudo";
import { Mensagem, classeBotao, classeBotaoPerigo, classeBotaoSecundario, classeBotaoTexto } from "@/components/ui";
import { rotuloAtividade } from "@/lib/atividades";
import type { SessaoRegistrada } from "@/lib/dados";
import { dataPorExtenso, horaLocal } from "@/lib/datas";
import { formatarDuracao } from "@/lib/tempo";
import { excluirSessao } from "./actions";
import { FormularioSessao } from "./formulario-sessao";

export function BotaoLancar({ disciplinas, hoje }: { disciplinas: DisciplinaOpcao[]; hoje: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className={classeBotao}>
        Lançar estudo
      </button>
      {aberto && <FormularioSessao disciplinas={disciplinas} hoje={hoje} aoFechar={() => setAberto(false)} />}
    </>
  );
}

export function ListaSessoes({
  sessoes,
  disciplinas,
  hoje,
}: {
  sessoes: SessaoRegistrada[];
  disciplinas: DisciplinaOpcao[];
  hoje: string;
}) {
  const [janela, setJanela] = useState<{ tipo: "editar" | "excluir"; sessao: SessaoRegistrada } | null>(null);
  const fechar = () => setJanela(null);
  const dias = [...Map.groupBy(sessoes, (s) => s.dia)];

  return (
    <div className="space-y-6">
      {dias.map(([dia, doDia]) => (
        <section key={dia} className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 px-6 py-4">
            <h2 className="text-sm font-semibold text-slate-900 first-letter:uppercase">{dataPorExtenso(dia)}</h2>
            <p className="text-sm font-semibold text-slate-900">
              {formatarDuracao(doDia.reduce((soma, s) => soma + s.segundos_liquidos, 0))}
            </p>
          </div>
          <ul className="divide-y divide-slate-100">
            {doDia.map((s) => (
              <li key={s.id} className="grid grid-cols-[7rem_1fr_auto_auto] items-center gap-6 px-6 py-3 text-sm">
                <p className="tabular-nums text-slate-500">
                  {s.horario_informado ? `${horaLocal(s.inicio)} às ${horaLocal(s.fim)}` : "Sem horário"}
                </p>
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{s.disciplina}</p>
                  <p className="text-slate-500">
                    {[
                      rotuloAtividade(s.atividade),
                      s.topico,
                      s.manual ? "lançada à mão" : s.editada_em ? "tempo corrigido" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-medium text-slate-900">{formatarDuracao(s.segundos_liquidos)}</p>
                  {s.segundos_brutos - s.segundos_liquidos >= 60 && (
                    <p className="text-xs text-slate-500">{formatarDuracao(s.segundos_brutos)} bruto</p>
                  )}
                </div>
                <div className="flex gap-3">
                  {(["editar", "excluir"] as const).map((tipo) => (
                    <button
                      key={tipo}
                      type="button"
                      aria-label={`${tipo === "editar" ? "Editar" : "Excluir"} sessão de ${s.disciplina}`}
                      onClick={() => setJanela({ tipo, sessao: s })}
                      className={classeBotaoTexto}
                    >
                      {tipo === "editar" ? "Editar" : "Excluir"}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {janela?.tipo === "editar" && (
        <FormularioSessao disciplinas={disciplinas} hoje={hoje} sessao={janela.sessao} aoFechar={fechar} />
      )}
      {janela?.tipo === "excluir" && <ConfirmarExclusao sessao={janela.sessao} aoFechar={fechar} />}
    </div>
  );
}

function ConfirmarExclusao({ sessao, aoFechar }: { sessao: SessaoRegistrada; aoFechar: () => void }) {
  const [erro, setErro] = useState<string>();
  const [excluindo, iniciar] = useTransition();

  return (
    <Dialogo titulo="Excluir esta sessão?" aoFechar={aoFechar}>
      <p className="text-sm text-slate-600">
        {formatarDuracao(sessao.segundos_liquidos)} de {sessao.disciplina}, {dataPorExtenso(sessao.dia)}. O tempo sai de
        todos os totais, e não dá para desfazer.
      </p>
      <Mensagem erro={erro} />
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={aoFechar} className={classeBotaoSecundario}>
          Cancelar
        </button>
        <button
          type="button"
          disabled={excluindo}
          onClick={() =>
            iniciar(async () => {
              const r = await excluirSessao(sessao.id);
              if (r.erro) setErro(r.erro);
              else aoFechar();
            })
          }
          className={classeBotaoPerigo}
        >
          {excluindo ? "Excluindo…" : "Excluir sessão"}
        </button>
      </div>
    </Dialogo>
  );
}
