"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Dialogo } from "@/components/dialogo";
import { SeletorEstudo, type DisciplinaOpcao, type Escolha } from "@/components/seletor-estudo";
import { Mensagem, classeBotao, classeBotaoSecundario, classeCampo } from "@/components/ui";
import type { Atividade } from "@/lib/atividades";
import type { SessaoRegistrada } from "@/lib/dados";
import { horaLocal } from "@/lib/datas";
import { salvarSessao } from "./actions";

type Props = {
  disciplinas: DisciplinaOpcao[];
  hoje: string;
  /** Sem sessão, o formulário lança uma nova. */
  sessao?: SessaoRegistrada;
  aoFechar: () => void;
};

export function FormularioSessao({ disciplinas, hoje, sessao, aoFechar }: Props) {
  const liquidos = sessao?.segundos_liquidos ?? 0;
  const pausados = sessao ? sessao.segundos_brutos - sessao.segundos_liquidos : 0;

  const [escolha, setEscolha] = useState<Escolha>({
    disciplinaId: sessao?.disciplina_id ?? disciplinas[0].id,
    topicoId: sessao?.topico_id ?? "",
    atividade: (sessao?.atividade as Atividade) ?? "teoria",
  });
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);
    const numero = (campo: string) => Number(form.get(campo) || 0);
    // Os campos só têm minutos: sem mudança, vale o tempo original com os segundos.
    const segundos = (minutos: number, original: number) =>
      minutos === Math.floor(original / 60) ? original : minutos * 60;

    const segundosLiquidos = segundos(numero("horas") * 60 + numero("minutos"), liquidos);
    if (segundosLiquidos <= 0) {
      setErro("Informe quanto tempo você estudou.");
      return;
    }
    iniciar(async () => {
      const r = await salvarSessao({
        id: sessao?.id ?? null,
        disciplinaId: escolha.disciplinaId,
        topicoId: escolha.topicoId || null,
        atividade: escolha.atividade,
        data: String(form.get("data")),
        hora: String(form.get("hora") ?? "") || null,
        segundosLiquidos,
        segundosPausados: segundos(numero("pausa"), pausados),
      });
      if (r.erro) setErro(r.erro);
      else aoFechar();
    });
  }

  return (
    <Dialogo titulo={sessao ? "Editar sessão" : "Lançar estudo"} aoFechar={aoFechar}>
      <form onSubmit={enviar} className="space-y-5">
        <div className="flex flex-wrap gap-x-6 gap-y-4">
          <label className="space-y-1">
            <span className="block text-sm font-medium text-slate-700">Data</span>
            <input
              name="data"
              type="date"
              required
              max={hoje}
              defaultValue={sessao?.dia ?? hoje}
              className={classeCampo}
            />
          </label>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium text-slate-700">Tempo estudado</legend>
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <input
                name="horas"
                type="number"
                aria-label="Horas"
                min={0}
                max={23}
                placeholder="0"
                defaultValue={Math.floor(liquidos / 3600) || ""}
                className={`${classeCampo} w-16`}
              />
              h
              <input
                name="minutos"
                type="number"
                aria-label="Minutos"
                min={0}
                max={59}
                placeholder="0"
                defaultValue={Math.floor((liquidos % 3600) / 60) || ""}
                className={`${classeCampo} w-16`}
              />
              min
            </div>
          </fieldset>
          <label className="space-y-1">
            <span className="block text-sm font-medium text-slate-700">Começou às (opcional)</span>
            <input
              name="hora"
              type="time"
              defaultValue={sessao?.horario_informado ? horaLocal(sessao.inicio) : ""}
              className={classeCampo}
            />
          </label>
          {sessao && (
            <label className="space-y-1">
              <span className="block text-sm font-medium text-slate-700">Tempo em pausa</span>
              <span className="flex items-center gap-2 text-sm text-slate-600">
                <input
                  name="pausa"
                  type="number"
                  min={0}
                  max={1439}
                  defaultValue={Math.floor(pausados / 60)}
                  className={`${classeCampo} w-20`}
                />
                min
              </span>
            </label>
          )}
        </div>
        <SeletorEstudo disciplinas={disciplinas} valor={escolha} aoMudar={setEscolha} />
        <Mensagem erro={erro} />
        <div className="flex justify-end gap-3">
          <button type="button" onClick={aoFechar} className={classeBotaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={salvando} className={classeBotao}>
            {salvando ? "Salvando…" : sessao ? "Salvar alterações" : "Lançar estudo"}
          </button>
        </div>
      </form>
    </Dialogo>
  );
}
