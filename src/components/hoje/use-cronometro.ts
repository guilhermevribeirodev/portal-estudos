"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Escolha } from "@/components/seletor-estudo";
import { hojeIso } from "@/lib/datas";
import { createClient } from "@/lib/supabase/client";
import { calcularTempos, type EstadoCronometro, type SessaoEncerrada } from "@/lib/tempo";

type RespostaRpc = PromiseLike<{ data: unknown; error: { message: string } | null }>;

const parametros = (e: Escolha) => ({
  p_disciplina: e.disciplinaId,
  p_atividade: e.atividade,
  p_topico: e.topicoId || null,
});

/** Sessão em andamento, sincronizada com o banco. O relógio da tela só redesenha: a conta vem dos horários gravados. */
export function useCronometro(estadoInicial: EstadoCronometro, hoje: string) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [estado, setEstado] = useState(estadoInicial);
  // Diferença entre o relógio do banco e o do navegador. O primeiro desenho usa o horário do
  // servidor, igual dos dois lados da hidratação; a diferença real é medida ao montar.
  const [diferenca, setDiferenca] = useState(0);
  const [agora, setAgora] = useState(() => Date.parse(estadoInicial.agora));
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const sessao = estado.sessao;

  const carregar = useCallback(async () => {
    const enviadoEm = Date.now();
    const { data, error } = await supabase.rpc("sessao_atual");
    if (error) {
      setErro("Não consegui falar com o banco. Confira a internet; o tempo continua contando.");
      return;
    }
    const novo = data as EstadoCronometro;
    const recebidoEm = Date.now();
    const novaDiferenca = Date.parse(novo.agora) - (enviadoEm + recebidoEm) / 2;
    setDiferenca(novaDiferenca);
    setAgora(recebidoEm + novaDiferenca);
    setEstado(novo);
  }, [supabase]);

  // Ao abrir e sempre que a aba volta a ficar visível: outra aba pode ter mudado a sessão, ou o dia pode ter virado.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincronização com o banco ao montar
    void carregar();
    const aoVoltar = () => {
      if (document.visibilityState !== "visible") return;
      setErro(null);
      void carregar();
      if (hojeIso() !== hoje) router.refresh();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [carregar, hoje, router]);

  useEffect(() => {
    if (!sessao) return;
    const id = setInterval(() => setAgora(Date.now() + diferenca), 1000);
    return () => clearInterval(id);
  }, [sessao, diferenca]);

  /** Executa uma ação no banco, ressincroniza e atualiza a página. Devolve null se falhar. */
  async function executar<T>(acao: () => RespostaRpc): Promise<{ data: T } | null> {
    setOcupado(true);
    setErro(null);
    try {
      const { data, error } = await acao();
      await carregar();
      if (error) {
        setErro(error.message);
        return null;
      }
      router.refresh();
      return { data: data as T };
    } finally {
      setOcupado(false);
    }
  }

  return {
    sessao,
    tempos: sessao ? calcularTempos(sessao, agora) : null,
    ocupado,
    erro,
    iniciar: (e: Escolha) => executar<string>(() => supabase.rpc("iniciar_sessao", parametros(e))),
    pausar: () => executar<null>(() => supabase.rpc("pausar_sessao")),
    retomar: () => executar<null>(() => supabase.rpc("retomar_sessao")),
    finalizar: () => executar<SessaoEncerrada>(() => supabase.rpc("finalizar_sessao")),
    trocar: (e: Escolha) => executar<SessaoEncerrada>(() => supabase.rpc("trocar_sessao", parametros(e))),
  };
}
