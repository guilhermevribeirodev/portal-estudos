"use client";

import { useState } from "react";
import { AvaliarRevisao } from "@/components/hoje/avaliar-revisao";
import { Cronometro } from "@/components/hoje/cronometro";
import { PainelSessaoEncerrada } from "@/components/hoje/sessao-encerrada";
import { useCronometro } from "@/components/hoje/use-cronometro";
import type { DisciplinaOpcao, Escolha } from "@/components/seletor-estudo";
import { BarraProgresso, Cartao, Secao, classeBotaoSecundario } from "@/components/ui";
import { rotuloAtividade } from "@/lib/atividades";
import { dataCurta, hojeIso } from "@/lib/datas";
import type { Revisao } from "@/lib/dados";
import type { Bloco } from "@/lib/sugestao";
import { formatarDuracao, type EstadoCronometro, type SessaoEncerrada } from "@/lib/tempo";

type Props = {
  hoje: string;
  disciplinas: DisciplinaOpcao[];
  estadoInicial: EstadoCronometro;
  /** Segundos líquidos já finalizados. */
  resumo: { hoje: number; semana: number; mes: number };
  metaMinutos: number;
  metaSemanaMinutos: number;
  revisoes: Revisao[];
  blocos: Bloco[];
  treino: string | null;
};

export function PainelHoje(props: Props) {
  const { hoje, disciplinas, resumo, metaMinutos, metaSemanaMinutos, revisoes, blocos, treino } = props;
  const cronometro = useCronometro(props.estadoInicial, hoje);
  const { sessao, tempos } = cronometro;

  const [encerrada, setEncerrada] = useState<{ sessao: SessaoEncerrada; resumoAntes: typeof resumo } | null>(null);
  const [escolha, setEscolha] = useState<Escolha>(() => ({
    disciplinaId: blocos[0]?.disciplinaId ?? disciplinas[0].id,
    topicoId: blocos[0]?.topicoId ?? "",
    atividade: blocos[0]?.atividade ?? "teoria",
  }));

  // Uma sessão conta no dia em que começou. Entre finalizar e a página recarregar os totais,
  // a sessão recém-encerrada é somada aqui, para o número não dar um passo para trás.
  const aoVivo = sessao && tempos && hojeIso(new Date(sessao.inicio)) === hoje ? tempos.liquido : 0;
  const recemEncerrada = encerrada?.resumoAntes === resumo ? encerrada.sessao.segundos_liquidos : 0;
  const extra = aoVivo + recemEncerrada;
  const feitoHoje = resumo.hoje + extra;
  const percentual = metaMinutos > 0 ? Math.round((feitoHoje / (metaMinutos * 60)) * 100) : 0;

  async function iniciar(e: Escolha) {
    setEscolha(e);
    if (await cronometro.iniciar(e)) setEncerrada(null);
  }

  const bloqueado = cronometro.ocupado || sessao !== null;
  const motivoBloqueio = sessao ? "Finalize a sessão em andamento primeiro" : undefined;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr_1fr]">
        <Cartao
          rotulo="Estudado hoje"
          valor={
            <>
              {formatarDuracao(feitoHoje)}
              {metaMinutos > 0 && (
                <span className="text-base font-normal text-slate-500"> de {formatarDuracao(metaMinutos * 60)}</span>
              )}
            </>
          }
        >
          {metaMinutos > 0 ? (
            <div className="mt-3 space-y-1">
              <BarraProgresso percentual={percentual} rotulo="Meta de hoje" />
              <p className="text-xs text-slate-500">{percentual}% da meta de hoje</p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">Sem meta para hoje na sua disponibilidade.</p>
          )}
        </Cartao>
        <Cartao rotulo="Nesta semana" valor={formatarDuracao(resumo.semana + extra)}>
          <p className="mt-1 text-xs text-slate-500">de {formatarDuracao(metaSemanaMinutos * 60)} previstas</p>
        </Cartao>
        <Cartao rotulo="Neste mês" valor={formatarDuracao(resumo.mes + extra)} />
      </div>

      <Cronometro
        cronometro={cronometro}
        disciplinas={disciplinas}
        escolha={escolha}
        aoEscolher={setEscolha}
        aoIniciar={() => iniciar(escolha)}
        aoEncerrar={(s) => setEncerrada({ sessao: s, resumoAntes: resumo })}
      />

      {encerrada && (
        <PainelSessaoEncerrada
          key={encerrada.sessao.id}
          sessao={encerrada.sessao}
          aoFechar={() => setEncerrada(null)}
        />
      )}

      {revisoes.length > 0 && (
        <Secao titulo={`Revisões para fazer (${revisoes.length})`} descricao="Comece por elas: cerca de 20 minutos.">
          <ul className="divide-y divide-slate-100">
            {revisoes.map((r) => {
              const atrasada = r.agendada_para < hoje;
              return (
                <li key={r.id} className="flex items-center justify-between gap-6 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{r.topico}</p>
                    <p className="text-sm text-slate-500">
                      {r.disciplina} · {r.extra ? "revisão extra" : `${r.numero}ª revisão`}
                      {atrasada && (
                        <span className="font-medium text-amber-700">
                          {" "}
                          · atrasada, era para {dataCurta(r.agendada_para)}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {r.falta_avaliar ? (
                      // Enquanto o painel da sessão pergunta a nota, não repete a pergunta aqui.
                      encerrada?.sessao.revisao_id !== r.id && <AvaliarRevisao revisaoId={r.id} />
                    ) : (
                      <button
                        type="button"
                        disabled={bloqueado}
                        title={motivoBloqueio}
                        onClick={() =>
                          iniciar({ disciplinaId: r.disciplina_id, topicoId: r.topico_id, atividade: "revisao" })
                        }
                        className={classeBotaoSecundario}
                      >
                        Revisar
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Secao>
      )}

      {(blocos.length > 0 || treino) && (
        <Secao titulo="Sugestão para hoje" descricao="As matérias mais atrasadas em relação ao peso de cada uma.">
          {treino && <p className="mb-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{treino}</p>}
          <ol className="divide-y divide-slate-100">
            {blocos.map((b) => (
              <li key={b.disciplinaId} className="flex items-center justify-between gap-6 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    {b.disciplina} · {formatarDuracao(b.minutos * 60)}
                  </p>
                  {b.topico && <p className="text-sm text-slate-600">{b.topico}</p>}
                  <p className="text-sm text-slate-500">{b.dica}</p>
                </div>
                <button
                  type="button"
                  disabled={bloqueado}
                  title={motivoBloqueio}
                  onClick={() =>
                    iniciar({ disciplinaId: b.disciplinaId, topicoId: b.topicoId ?? "", atividade: b.atividade })
                  }
                  className={`${classeBotaoSecundario} shrink-0`}
                >
                  Começar {rotuloAtividade(b.atividade).toLowerCase()}
                </button>
              </li>
            ))}
          </ol>
        </Secao>
      )}
    </div>
  );
}
