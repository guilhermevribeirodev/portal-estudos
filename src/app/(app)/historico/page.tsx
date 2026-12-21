import { Suspense } from "react";
import { Filtros } from "@/components/filtros";
import { SemConcurso } from "@/components/sem-concurso";
import { Esqueleto, Vazio } from "@/components/ui";
import { LIMITE_SESSOES, buscarConcursoAtivo, buscarDisciplinas, buscarSessoes } from "@/lib/dados";
import { hojeIso } from "@/lib/datas";
import { lerOpcao, lerPeriodo } from "@/lib/periodos";
import { BotaoLancar, ListaSessoes } from "./lista-sessoes";

export default function HistoricoPage({ searchParams }: PageProps<"/historico">) {
  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Histórico</h1>
      <Suspense fallback={<Esqueleto alturas={["h-16", "h-48", "h-48"]} />}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/historico">, "searchParams">) {
  const [params, concurso] = await Promise.all([searchParams, buscarConcursoAtivo()]);
  if (!concurso) return <SemConcurso />;

  const hoje = hojeIso();
  const periodo = lerPeriodo(params, hoje, "30dias");
  const disciplinas = await buscarDisciplinas(concurso.id);
  const disciplina = lerOpcao(params.disciplina, disciplinas.map((d) => d.id));
  const sessoes = await buscarSessoes({ concursoId: concurso.id, ...periodo, disciplina });
  const opcoes = disciplinas.map((d) => ({
    id: d.id,
    nome: d.nome,
    bloco: d.bloco,
    topicos: d.topicos.map((t) => ({ id: t.id, titulo: t.titulo })),
  }));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Filtros
          periodo={periodo}
          filtros={[
            {
              nome: "disciplina",
              rotulo: "Disciplina",
              valor: disciplina ?? "",
              opcoes: [{ valor: "", rotulo: "Todas" }, ...disciplinas.map((d) => ({ valor: d.id, rotulo: d.nome }))],
            },
          ]}
        />
        <BotaoLancar disciplinas={opcoes} hoje={hoje} />
      </div>
      {sessoes.length === 0 ? (
        <Vazio titulo="Nenhuma sessão neste período">
          <p>As sessões do cronômetro aparecem aqui. Esqueceu de cronometrar? Use “Lançar estudo”.</p>
        </Vazio>
      ) : (
        <ListaSessoes sessoes={sessoes} disciplinas={opcoes} hoje={hoje} />
      )}
      {sessoes.length === LIMITE_SESSOES && (
        <p className="text-sm text-slate-500">
          Mostrando as {LIMITE_SESSOES} sessões mais recentes. Para ver as anteriores, escolha um período menor.
        </p>
      )}
    </>
  );
}
