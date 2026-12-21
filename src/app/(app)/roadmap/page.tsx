import { Suspense } from "react";
import { SemConcurso } from "@/components/sem-concurso";
import { BarraProgresso, Cartao, Esqueleto } from "@/components/ui";
import {
  buscarConcursoAtivo,
  buscarDisciplinas,
  buscarDisponibilidade,
  buscarResumoHoras,
  buscarTempoPorDisciplina,
  type Disciplina,
  type StatusTopico,
} from "@/lib/dados";
import { dataRelativa, hojeIso } from "@/lib/datas";
import { segundosAlvo } from "@/lib/plano";
import { formatarDuracao } from "@/lib/tempo";
import { AcaoTopico } from "./acao-topico";

const STATUS: Record<StatusTopico, { rotulo: string; classe: string }> = {
  nao_iniciado: { rotulo: "Não iniciado", classe: "bg-slate-100 text-slate-600" },
  em_estudo: { rotulo: "Em estudo", classe: "bg-amber-50 text-amber-800" },
  estudado: { rotulo: "Estudado", classe: "bg-indigo-50 text-indigo-700" },
  em_revisao: { rotulo: "Em revisão", classe: "bg-indigo-50 text-indigo-700" },
  dominado: { rotulo: "Dominado", classe: "bg-emerald-50 text-emerald-800" },
};

const BLOCOS = [
  { id: "basicos", titulo: "Conhecimentos básicos" },
  { id: "especificos", titulo: "Conhecimentos específicos" },
] as const;

export default function RoadmapPage() {
  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Roadmap</h1>
      <Suspense fallback={<Esqueleto alturas={["h-32", "h-96"]} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

function contar(disciplinas: Disciplina[]) {
  const topicos = disciplinas.flatMap((d) => d.topicos);
  const dominados = topicos.filter((t) => t.status === "dominado").length;
  const estudados = topicos.filter((t) => ["estudado", "em_revisao", "dominado"].includes(t.status)).length;
  const parte = (n: number) => (topicos.length ? Math.round((n / topicos.length) * 100) : 0);
  return { total: topicos.length, estudados, dominados, pctEstudados: parte(estudados), pctDominados: parte(dominados) };
}

async function Conteudo() {
  const concurso = await buscarConcursoAtivo();
  if (!concurso) return <SemConcurso />;

  const hoje = hojeIso();
  const [disciplinas, disponibilidade, resumo, tempos] = await Promise.all([
    buscarDisciplinas(concurso.id),
    buscarDisponibilidade(),
    buscarResumoHoras(),
    buscarTempoPorDisciplina(),
  ]);
  const horas = (d: Disciplina) => tempos.get(d.id)?.segundos_total ?? 0;
  const totalHoras = disciplinas.reduce((soma, d) => soma + horas(d), 0);
  const totalPeso = disciplinas.reduce((soma, d) => soma + d.peso, 0);
  const alvo = segundosAlvo({
    disponibilidade,
    hoje,
    dataProva: concurso.data_prova,
    segundosEstudados: totalHoras,
    segundosHoje: resumo.hoje,
  });
  const geral = contar(disciplinas);

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        <Cartao rotulo="Tópicos estudados" valor={`${geral.pctEstudados}%`}>
          <p className="mt-1 text-xs text-slate-500">
            {geral.estudados} de {geral.total}
          </p>
        </Cartao>
        <Cartao rotulo="Tópicos dominados" valor={`${geral.pctDominados}%`}>
          <p className="mt-1 text-xs text-slate-500">
            {geral.dominados} de {geral.total}, confirmados nas revisões
          </p>
        </Cartao>
        <Cartao rotulo="Horas estudadas" valor={formatarDuracao(totalHoras)}>
          {alvo !== null && (
            <p className="mt-1 text-xs text-slate-500">
              de cerca de {Math.round(alvo / 3600)}h até a prova, pela sua disponibilidade
            </p>
          )}
        </Cartao>
      </div>

      {BLOCOS.map((bloco) => (
        <section key={bloco.id} className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">{bloco.titulo}</h2>
          {disciplinas
            .filter((d) => d.bloco === bloco.id)
            .map((d) => (
              <CartaoDisciplina
                key={d.id}
                disciplina={d}
                segundos={horas(d)}
                alvo={alvo === null ? null : (alvo * d.peso) / totalPeso}
                hoje={hoje}
              />
            ))}
        </section>
      ))}
    </>
  );
}

function CartaoDisciplina({
  disciplina,
  segundos,
  alvo,
  hoje,
}: {
  disciplina: Disciplina;
  segundos: number;
  alvo: number | null;
  hoje: string;
}) {
  const c = contar([disciplina]);
  return (
    <details className="group rounded-2xl border border-slate-200 bg-white">
      <summary className="grid cursor-pointer list-none grid-cols-[1rem_1fr_14rem_9rem] items-center gap-4 rounded-2xl px-6 py-4 focus-visible:outline-2 focus-visible:outline-indigo-600 [&::-webkit-details-marker]:hidden">
        <svg aria-hidden viewBox="0 0 16 16" className="size-4 text-slate-400 transition-transform group-open:rotate-90">
          <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-sm font-medium text-slate-900">{disciplina.nome}</span>
        <span className="space-y-1">
          <BarraProgresso percentual={c.pctEstudados} rotulo={`Tópicos estudados em ${disciplina.nome}`} />
          <span className="block text-xs text-slate-500">
            {c.estudados} de {c.total} estudados · {c.dominados} {c.dominados === 1 ? "dominado" : "dominados"}
          </span>
        </span>
        <span className="text-right text-sm tabular-nums text-slate-700">
          {formatarDuracao(segundos)}
          {alvo !== null && <span className="text-slate-500"> de ~{Math.round(alvo / 3600)}h</span>}
        </span>
      </summary>
      <table className="w-full border-t border-slate-100 text-sm">
        <thead className="sr-only">
          <tr>
            <th>Tópico</th>
            <th>Status</th>
            <th>Tempo</th>
            <th>Próxima revisão</th>
            <th>Ação</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {disciplina.topicos.map((t) => (
            <tr key={t.id}>
              <td className="py-2.5 pl-14 pr-4 text-slate-800">{t.titulo}</td>
              <td className="w-32 py-2.5 pr-4">
                <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${STATUS[t.status].classe}`}>
                  {STATUS[t.status].rotulo}
                </span>
              </td>
              <td className="w-20 py-2.5 pr-4 text-right tabular-nums text-slate-600">
                {t.segundos_liquidos > 0 ? formatarDuracao(t.segundos_liquidos) : ""}
              </td>
              <td className="w-36 py-2.5 pr-4 text-xs text-slate-500">
                {t.proxima_revisao && (
                  <span className={t.proxima_revisao < hoje ? "font-medium text-amber-700" : undefined}>
                    Revisar {dataRelativa(t.proxima_revisao, hoje)}
                  </span>
                )}
              </td>
              <td className="w-40 py-2.5 pr-6 text-right">
                <AcaoTopico topico={t} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
