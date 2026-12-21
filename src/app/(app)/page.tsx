import { Suspense } from "react";
import Link from "next/link";
import { Cronometro } from "@/components/cronometro";
import {
  buscarConcursoAtivo,
  buscarDisciplinas,
  buscarDisponibilidade,
  buscarSegundosDoDia,
  buscarSessaoAtual,
} from "@/lib/dados";
import { dataPorExtenso, diaDaSemanaLocal, diasAte, hojeIso, nomeDoDia } from "@/lib/datas";
import { classeBotao } from "@/components/ui";

export default function HojePage() {
  return (
    <Suspense fallback={<EsqueletoHoje />}>
      <ConteudoHoje />
    </Suspense>
  );
}

async function ConteudoHoje() {
  // As consultas passam pelo cliente do Supabase, que chama io(): daqui em diante tudo é por requisição.
  const [concurso, disponibilidade, sessaoAtual] = await Promise.all([
    buscarConcursoAtivo(),
    buscarDisponibilidade(),
    buscarSessaoAtual(),
  ]);
  const dia = diaDaSemanaLocal();
  const hoje = hojeIso();
  const [disciplinas, segundosHoje] = await Promise.all([
    concurso ? buscarDisciplinas(concurso.id) : Promise.resolve([]),
    buscarSegundosDoDia(hoje),
  ]);

  const faltam = concurso?.data_prova ? diasAte(concurso.data_prova) : null;

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500 first-letter:uppercase">
            {nomeDoDia(dia)}, {dataPorExtenso()}
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">Hoje</h1>
        </div>
        {faltam !== null && (
          <p className="text-sm text-slate-500">
            <span className="text-2xl font-semibold text-slate-900">{faltam}</span> dias até a prova
          </p>
        )}
      </div>

      {disciplinas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8">
          <p className="text-base font-semibold text-slate-900">Falta importar o roadmap</p>
          <p className="mt-1 text-sm text-slate-600">
            Para usar o cronômetro, importe as disciplinas e os tópicos do edital.
          </p>
          <Link href="/configuracoes" className={`${classeBotao} mt-4 inline-block`}>
            Ir para Configurações
          </Link>
        </div>
      ) : (
        <Cronometro
          disciplinas={disciplinas.map((d) => ({
            id: d.id,
            nome: d.nome,
            bloco: d.bloco,
            topicos: d.topicos.map((t) => ({ id: t.id, titulo: t.titulo, status: t.status })),
          }))}
          estadoInicial={sessaoAtual}
          segundosHojeFinalizados={segundosHoje}
          metaMinutos={disponibilidade[dia]}
        />
      )}
    </div>
  );
}

function EsqueletoHoje() {
  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Hoje</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}
