import { Suspense } from "react";
import { Filtros } from "@/components/filtros";
import { BarrasComAlvo } from "@/components/graficos/barras-com-alvo";
import { GraficoColunas } from "@/components/graficos/colunas";
import { GraficoEvolucao } from "@/components/graficos/evolucao";
import { LegendaFeitoPrevisto } from "@/components/graficos/legenda";
import { SemConcurso } from "@/components/sem-concurso";
import { Cartao, Esqueleto, Secao, Vazio } from "@/components/ui";
import { ATIVIDADES } from "@/lib/atividades";
import { buscarConcursoAtivo, buscarDisciplinas, buscarDisponibilidade, buscarRelatorio } from "@/lib/dados";
import { hojeIso } from "@/lib/datas";
import { INICIO_DOS_TEMPOS, lerOpcao, lerPeriodo } from "@/lib/periodos";
import { GRUPOS, faseEm } from "@/lib/plano";
import { montarColunas, montarEvolucao } from "@/lib/series";
import { formatarDuracao } from "@/lib/tempo";

const METRICAS = [
  { valor: "liquido", rotulo: "Líquido (estudo de fato)" },
  { valor: "bruto", rotulo: "Bruto (com as pausas)" },
];

export default function RelatoriosPage({ searchParams }: PageProps<"/relatorios">) {
  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Relatórios</h1>
      <Suspense fallback={<Esqueleto alturas={["h-16", "h-32", "h-80", "h-80"]} />}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/relatorios">, "searchParams">) {
  const [params, concurso] = await Promise.all([searchParams, buscarConcursoAtivo()]);
  if (!concurso) return <SemConcurso />;

  const hoje = hojeIso();
  const periodo = lerPeriodo(params, hoje, "semana");
  const [disciplinas, disponibilidade] = await Promise.all([
    buscarDisciplinas(concurso.id),
    buscarDisponibilidade(),
  ]);
  const disciplina = lerOpcao(params.disciplina, disciplinas.map((d) => d.id));
  const atividade = lerOpcao(params.atividade, ATIVIDADES.map((a) => a.valor));
  const metrica = lerOpcao(params.metrica, ["liquido", "bruto"]) ?? "liquido";
  const relatorio = await buscarRelatorio({ ...periodo, disciplina, atividade });

  const medir = (h: { liquidos: number; brutos: number }) => (metrica === "bruto" ? h.brutos : h.liquidos);
  const total = medir(relatorio);

  // O plano começa quando o concurso foi cadastrado; antes disso não havia tempo previsto.
  const inicioDoPlano = hojeIso(new Date(concurso.created_at));
  const primeiroRegistro = relatorio.por_dia[0]?.dia ?? hoje;
  const intervalo = {
    inicio:
      periodo.inicio === INICIO_DOS_TEMPOS
        ? primeiroRegistro < inicioDoPlano ? primeiroRegistro : inicioDoPlano
        : periodo.inicio,
    fim: periodo.fim,
  };

  // A disponibilidade é de estudo líquido e não se divide por atividade: só compara quando faz sentido.
  const totalPeso = disciplinas.reduce((soma, d) => soma + d.peso, 0);
  const comparaPlano = metrica === "liquido" && !atividade;
  const pesoFiltrado = disciplinas.find((d) => d.id === disciplina)?.peso;
  const colunas = montarColunas({
    intervalo,
    horas: relatorio.por_dia.map((d) => ({ dia: d.dia, segundos: medir(d) })),
    disponibilidade,
    inicioDoPlano,
    fatia: comparaPlano ? (pesoFiltrado ?? totalPeso) / totalPeso : null,
  });
  const previsto = comparaPlano ? colunas.reduce((soma, c) => soma + (c.previsto ?? 0), 0) : null;
  const diasComEstudo = relatorio.por_dia.filter((d) => medir(d) > 0).length;

  const horasDisciplina = new Map(relatorio.por_disciplina.map((d) => [d.disciplina_id, medir(d)]));
  const horasAtividade = new Map(relatorio.por_atividade.map((a) => [a.atividade, medir(a)]));
  const fase = faseEm(periodo.fim, concurso.data_prova);
  const porSemana = colunas.length > 0 && colunas[0].titulo.includes(" a ");

  return (
    <>
      <Filtros
        periodo={periodo}
        filtros={[
          {
            nome: "disciplina",
            rotulo: "Disciplina",
            valor: disciplina ?? "",
            opcoes: [{ valor: "", rotulo: "Todas" }, ...disciplinas.map((d) => ({ valor: d.id, rotulo: d.nome }))],
          },
          {
            nome: "atividade",
            rotulo: "Atividade",
            valor: atividade ?? "",
            opcoes: [{ valor: "", rotulo: "Todas" }, ...ATIVIDADES],
          },
          { nome: "metrica", rotulo: "Tempo", valor: metrica, opcoes: METRICAS },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Cartao rotulo={metrica === "bruto" ? "Tempo bruto" : "Tempo líquido"} valor={formatarDuracao(total)}>
          <p className="mt-1 text-xs text-slate-500">
            {previsto !== null && previsto > 0
              ? `${Math.round((total / previsto) * 100)}% das ${formatarDuracao(previsto)} previstas no período`
              : metrica === "liquido"
                ? `${formatarDuracao(relatorio.brutos)} bruto`
                : `${formatarDuracao(relatorio.liquidos)} líquido`}
          </p>
        </Cartao>
        <Cartao rotulo="Dias com estudo" valor={diasComEstudo}>
          <p className="mt-1 text-xs text-slate-500">
            {diasComEstudo > 0 ? `Média de ${formatarDuracao(total / diasComEstudo)} por dia estudado` : "Nenhum no período"}
          </p>
        </Cartao>
        <Cartao rotulo="Tempo em pausa" valor={formatarDuracao(relatorio.brutos - relatorio.liquidos)}>
          <p className="mt-1 text-xs text-slate-500">
            {relatorio.sessoes} {relatorio.sessoes === 1 ? "sessão" : "sessões"}
          </p>
        </Cartao>
      </div>

      {relatorio.sessoes === 0 ? (
        <Vazio titulo="Nenhum estudo com esses filtros">
          <p>Escolha outro período ou limpe os filtros.</p>
        </Vazio>
      ) : (
        <>
          <Secao
            titulo={porSemana ? "Horas por semana" : "Horas por dia"}
            acao={<LegendaFeitoPrevisto feito="Feito" previsto={comparaPlano ? "Previsto" : null} />}
          >
            <GraficoColunas colunas={colunas} />
          </Secao>

          {!disciplina && (
            <Secao
              titulo="Horas por disciplina"
              descricao={comparaPlano ? "O previsto divide o tempo do período pelo peso de cada disciplina." : undefined}
              acao={<LegendaFeitoPrevisto feito="Feito" previsto={comparaPlano ? "Previsto" : null} />}
            >
              <BarrasComAlvo
                barras={disciplinas
                  .map((d) => {
                    const valor = horasDisciplina.get(d.id) ?? 0;
                    const alvo = previsto === null ? null : (previsto * d.peso) / totalPeso;
                    return {
                      chave: d.id,
                      rotulo: d.nome,
                      valor,
                      alvo,
                      texto: formatarDuracao(valor),
                      textoAlvo: alvo === null ? null : `de ${formatarDuracao(alvo)}`,
                    };
                  })
                  .sort((a, b) => b.valor - a.valor)}
              />
            </Secao>
          )}

          {!atividade && (
            <Secao
              titulo="Como o tempo se divide"
              descricao={`Comparado com o ideal da fase ${fase.numero} (${fase.nome.toLowerCase()}).`}
              acao={<LegendaFeitoPrevisto feito="Seu tempo" previsto="Ideal" />}
            >
              <BarrasComAlvo
                barras={GRUPOS.map((g) => {
                  const soma = g.atividades.reduce((acc, a) => acc + (horasAtividade.get(a) ?? 0), 0);
                  const parte = total > 0 ? Math.round((soma / total) * 100) : 0;
                  return {
                    chave: g.id,
                    rotulo: g.rotulo,
                    valor: parte,
                    alvo: fase.ideal[g.id],
                    texto: `${parte}%`,
                    textoAlvo: `ideal ${fase.ideal[g.id]}%`,
                  };
                })}
              />
            </Secao>
          )}
        </>
      )}

      <Secao titulo="Tópicos estudados e dominados" descricao="Total acumulado no período escolhido.">
        <GraficoEvolucao
          pontos={montarEvolucao(
            disciplinas.filter((d) => !disciplina || d.id === disciplina).flatMap((d) => d.topicos),
            intervalo,
          )}
        />
      </Secao>
    </>
  );
}
