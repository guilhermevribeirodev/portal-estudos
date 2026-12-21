"use client";

import { useState } from "react";
import { SeletorEstudo, type DisciplinaOpcao, type Escolha } from "@/components/seletor-estudo";
import type { useCronometro } from "@/components/hoje/use-cronometro";
import { Mensagem, classeBotao, classeBotaoSecundario } from "@/components/ui";
import { rotuloAtividade } from "@/lib/atividades";
import { formatarRelogio, type SessaoEncerrada } from "@/lib/tempo";

const QUATRO_HORAS = 4 * 3600;

export function Cronometro({
  cronometro,
  disciplinas,
  escolha,
  aoEscolher,
  aoIniciar,
  aoEncerrar,
}: {
  cronometro: ReturnType<typeof useCronometro>;
  disciplinas: DisciplinaOpcao[];
  escolha: Escolha;
  aoEscolher: (escolha: Escolha) => void;
  aoIniciar: () => void;
  aoEncerrar: (sessao: SessaoEncerrada) => void;
}) {
  const { sessao, tempos, ocupado, erro } = cronometro;
  const [trocando, setTrocando] = useState(false);
  const seletor = <SeletorEstudo disciplinas={disciplinas} valor={escolha} aoMudar={aoEscolher} />;

  async function encerrar(acao: ReturnType<typeof cronometro.finalizar>) {
    const r = await acao;
    if (!r) return;
    setTrocando(false);
    aoEncerrar(r.data);
  }

  if (!sessao || !tempos) {
    return (
      <section aria-label="Cronômetro" className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">Nova sessão de estudo</h2>
          <p aria-hidden className="font-mono text-5xl font-semibold tabular-nums text-slate-300">
            0:00:00
          </p>
        </div>
        {seletor}
        <button type="button" disabled={ocupado} onClick={aoIniciar} className={classeBotao}>
          {ocupado ? "Aguarde…" : "Iniciar"}
        </button>
        <Mensagem erro={erro} />
      </section>
    );
  }

  const pausada = sessao.status === "pausada";
  return (
    <section aria-label="Cronômetro" className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="text-sm font-medium text-indigo-700">
            {pausada ? "Pausado" : "Estudando"} · {rotuloAtividade(sessao.atividade)}
          </p>
          <p className="mt-1 text-lg font-semibold text-slate-900">{sessao.disciplina}</p>
          {sessao.topico && <p className="text-sm text-slate-500">{sessao.topico}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p
            role="timer"
            aria-label="Tempo líquido"
            className={`font-mono text-5xl font-semibold tabular-nums ${pausada ? "text-slate-400" : "text-slate-900"}`}
          >
            {formatarRelogio(tempos.liquido)}
          </p>
          <p className="text-xs text-slate-500">
            líquido · bruto <span className="tabular-nums">{formatarRelogio(tempos.bruto)}</span>
          </p>
        </div>
      </div>

      {!pausada && tempos.liquido > QUATRO_HORAS && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Esta sessão passou de 4 horas. Esqueceu o cronômetro ligado? Finalize e corrija o tempo no Histórico.
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={ocupado} onClick={() => encerrar(cronometro.finalizar())} className={classeBotao}>
          Finalizar
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={pausada ? cronometro.retomar : cronometro.pausar}
          className={classeBotaoSecundario}
        >
          {pausada ? "Retomar" : "Pausar"}
        </button>
        <button
          type="button"
          disabled={ocupado}
          aria-expanded={trocando}
          onClick={() => setTrocando(!trocando)}
          className={classeBotaoSecundario}
        >
          {trocando ? "Cancelar troca" : "Trocar matéria"}
        </button>
      </div>

      {trocando && (
        <div className="space-y-4 rounded-xl bg-slate-50 p-4">
          <p className="text-sm text-slate-600">A sessão atual é finalizada e a nova começa em seguida.</p>
          {seletor}
          <button
            type="button"
            disabled={ocupado}
            onClick={() => encerrar(cronometro.trocar(escolha))}
            className={classeBotao}
          >
            Finalizar e começar esta
          </button>
        </div>
      )}
      <Mensagem erro={erro} />
    </section>
  );
}
