"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ATIVIDADES, rotuloAtividade, type Atividade } from "@/lib/atividades";
import { calcularTempos, formatarDuracao, formatarRelogio, type EstadoCronometro } from "@/lib/tempo";
import { classeBotao, classeBotaoSecundario, classeCampo } from "@/components/ui";

type TopicoOpcao = { id: string; titulo: string; status: string };
export type DisciplinaOpcao = { id: string; nome: string; bloco: string; topicos: TopicoOpcao[] };

const QUATRO_HORAS = 4 * 3600;

type Props = {
  disciplinas: DisciplinaOpcao[];
  estadoInicial: EstadoCronometro;
  segundosHojeFinalizados: number;
  metaMinutos: number;
};

export function Cronometro({ disciplinas, estadoInicial, segundosHojeFinalizados, metaMinutos }: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [estado, setEstado] = useState(estadoInicial);
  // Diferença entre o relógio do banco e o do navegador: o tempo exibido segue o banco.
  // Começa com o horário que veio do servidor (igual no servidor e no navegador, sem divergência
  // na hidratação); a diferença real é medida logo ao montar, em carregar().
  const [diferenca, setDiferenca] = useState(0);
  const [agora, setAgora] = useState(() => Date.parse(estadoInicial.agora));
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [trocando, setTrocando] = useState(false);

  const [disciplinaId, setDisciplinaId] = useState(disciplinas[0]?.id ?? "");
  const [topicoId, setTopicoId] = useState("");
  const [atividade, setAtividade] = useState<Atividade>("teoria");

  const sessao = estado.sessao;
  const topicosDaDisciplina = disciplinas.find((d) => d.id === disciplinaId)?.topicos ?? [];

  const carregar = useCallback(async () => {
    const enviadoEm = Date.now();
    const { data, error } = await supabase.rpc("sessao_atual");
    if (error) {
      setErro(error.message);
      return;
    }
    const novo = data as EstadoCronometro;
    // Compensa metade do tempo de ida e volta da requisição.
    const meio = (Date.now() - enviadoEm) / 2;
    const novaDiferenca = Date.parse(novo.agora) - (enviadoEm + meio);
    setDiferenca(novaDiferenca);
    setAgora(Date.now() + novaDiferenca);
    setEstado(novo);
  }, [supabase]);

  // Sincroniza ao abrir e sempre que a aba volta a ficar visível (outra aba pode ter mudado a sessão).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincronização com o banco ao montar
    void carregar();
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void carregar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [carregar]);

  // Relógio da tela: só redesenha; o tempo de verdade é sempre recalculado dos horários do banco.
  useEffect(() => {
    if (!sessao) return;
    const id = setInterval(() => setAgora(Date.now() + diferenca), 1000);
    return () => clearInterval(id);
  }, [sessao, diferenca]);

  async function executar(acao: () => PromiseLike<{ error: { message: string } | null; data?: unknown }>) {
    setOcupado(true);
    setErro(null);
    setAviso(null);
    const { error, data } = await acao();
    if (error) setErro(error.message);
    await carregar();
    setOcupado(false);
    router.refresh();
    return error ? null : data;
  }

  async function iniciar() {
    await executar(() =>
      supabase.rpc("iniciar_sessao", {
        p_disciplina: disciplinaId,
        p_atividade: atividade,
        p_topico: topicoId || null,
      }),
    );
  }

  async function finalizar() {
    const r = (await executar(() => supabase.rpc("finalizar_sessao"))) as { segundos_liquidos: number } | null;
    if (r) setAviso(`Sessão registrada: ${formatarDuracao(r.segundos_liquidos)} líquidos.`);
  }

  async function trocar() {
    const ok = await executar(() =>
      supabase.rpc("trocar_sessao", {
        p_disciplina: disciplinaId,
        p_atividade: atividade,
        p_topico: topicoId || null,
      }),
    );
    if (ok !== null) {
      setTrocando(false);
      setAviso("Sessão anterior registrada. Nova sessão iniciada.");
    }
  }

  const tempos = sessao ? calcularTempos(sessao, agora) : { bruto: 0, liquido: 0 };
  const hojeTotal = segundosHojeFinalizados + tempos.liquido;
  const metaSegundos = metaMinutos * 60;
  const percentual = metaSegundos > 0 ? Math.min(100, Math.round((hojeTotal / metaSegundos) * 100)) : 0;

  const seletores = (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-1">
          <span className="text-sm font-medium text-slate-700">Disciplina</span>
          <select
            value={disciplinaId}
            onChange={(e) => {
              setDisciplinaId(e.target.value);
              setTopicoId("");
            }}
            className={`${classeCampo} w-full`}
          >
            {(["basicos", "especificos"] as const).map((bloco) => (
              <optgroup key={bloco} label={bloco === "basicos" ? "Conhecimentos básicos" : "Conhecimentos específicos"}>
                {disciplinas
                  .filter((d) => d.bloco === bloco)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nome}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium text-slate-700">Tópico (opcional)</span>
          <select value={topicoId} onChange={(e) => setTopicoId(e.target.value)} className={`${classeCampo} w-full`}>
            <option value="">Sem tópico específico</option>
            {topicosDaDisciplina.map((t) => (
              <option key={t.id} value={t.id}>
                {t.titulo}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="space-y-1">
        <span className="text-sm font-medium text-slate-700">Atividade</span>
        <div className="flex flex-wrap gap-2">
          {ATIVIDADES.map((a) => (
            <button
              key={a.valor}
              type="button"
              onClick={() => setAtividade(a.valor)}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                atividade === a.valor
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {a.rotulo}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Cartao rotulo="Meta de hoje" valor={formatarDuracao(metaSegundos)} />
        <Cartao rotulo="Estudado hoje (líquido)" valor={formatarDuracao(hojeTotal)}>
          <div className="mt-3 h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-indigo-600 transition-all" style={{ width: `${percentual}%` }} />
          </div>
          <p className="mt-1 text-xs text-slate-500">{percentual}% da meta</p>
        </Cartao>
        <Cartao rotulo="Sessão atual (bruto)" valor={sessao ? formatarDuracao(tempos.bruto) : "—"} />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        {sessao ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
                  {sessao.status === "pausada" ? "Pausado" : "Estudando"} · {rotuloAtividade(sessao.atividade)}
                </p>
                <p className="mt-1 text-lg font-semibold text-slate-900">{sessao.disciplina}</p>
                {sessao.topico && <p className="text-sm text-slate-500">{sessao.topico}</p>}
              </div>
              <div className="text-right">
                <p
                  className={`font-mono text-5xl font-semibold tabular-nums ${
                    sessao.status === "pausada" ? "text-slate-400" : "text-slate-900"
                  }`}
                >
                  {formatarRelogio(tempos.liquido)}
                </p>
                <p className="text-xs text-slate-500">
                  líquido · bruto {formatarRelogio(tempos.bruto)}
                </p>
              </div>
            </div>

            {sessao.status === "ativa" && tempos.bruto > QUATRO_HORAS && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                Esta sessão passou de 4 horas. Esqueceu o cronômetro ligado? Finalize e depois ajuste o horário no
                Histórico.
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              {sessao.status === "ativa" ? (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => executar(() => supabase.rpc("pausar_sessao"))}
                  className={classeBotaoSecundario}
                >
                  Pausar
                </button>
              ) : (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => executar(() => supabase.rpc("retomar_sessao"))}
                  className={classeBotao}
                >
                  Retomar
                </button>
              )}
              <button type="button" disabled={ocupado} onClick={finalizar} className={classeBotao}>
                Finalizar
              </button>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => setTrocando((v) => !v)}
                className={classeBotaoSecundario}
              >
                {trocando ? "Cancelar troca" : "Trocar matéria"}
              </button>
            </div>

            {trocando && (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm text-slate-600">
                  A sessão atual será finalizada e uma nova começa imediatamente com a escolha abaixo.
                </p>
                {seletores}
                <button type="button" disabled={ocupado || !disciplinaId} onClick={trocar} className={classeBotao}>
                  Finalizar e começar esta
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">Nova sessão de estudo</h2>
              <p className="font-mono text-5xl font-semibold tabular-nums text-slate-300">0:00:00</p>
            </div>
            {seletores}
            <button type="button" disabled={ocupado || !disciplinaId} onClick={iniciar} className={classeBotao}>
              {ocupado ? "Iniciando…" : "Iniciar"}
            </button>
          </div>
        )}

        {(erro || aviso) && (
          <p className={`mt-4 text-sm ${erro ? "text-red-600" : "text-emerald-600"}`}>{erro ?? aviso}</p>
        )}
      </section>
    </div>
  );
}

function Cartao({ rotulo, valor, children }: { rotulo: string; valor: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{rotulo}</p>
      <p className="mt-1 text-3xl font-semibold text-slate-900">{valor}</p>
      {children}
    </div>
  );
}
