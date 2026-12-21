import { Suspense } from "react";
import { PainelHoje } from "@/components/hoje/painel-hoje";
import { SemConcurso } from "@/components/sem-concurso";
import { Esqueleto } from "@/components/ui";
import {
  buscarConcursoAtivo,
  buscarDisciplinas,
  buscarDisponibilidade,
  buscarResumoHoras,
  buscarRevisoesDevidas,
  buscarSessaoAtual,
  buscarTempoPorDisciplina,
} from "@/lib/dados";
import { dataPorExtenso, diaDaSemana, diasEntre, hojeIso } from "@/lib/datas";
import { faseEm, treinoDoDia } from "@/lib/plano";
import { sugerirBlocos } from "@/lib/sugestao";

export default function HojePage() {
  return (
    <div className="max-w-5xl">
      <Suspense fallback={<Esqueleto alturas={["h-14", "h-32", "h-72"]} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  // A primeira consulta passa pelo cliente do Supabase, que chama io(): daí em diante tudo é por requisição.
  const concurso = await buscarConcursoAtivo();
  const hoje = hojeIso();
  if (!concurso) {
    return (
      <div className="space-y-6">
        <Cabecalho hoje={hoje} dataProva={null} />
        <SemConcurso />
      </div>
    );
  }

  const [disciplinas, disponibilidade, estadoInicial, resumo, tempos, revisoes] = await Promise.all([
    buscarDisciplinas(concurso.id),
    buscarDisponibilidade(),
    buscarSessaoAtual(),
    buscarResumoHoras(),
    buscarTempoPorDisciplina(),
    buscarRevisoesDevidas(concurso.id, hoje),
  ]);
  const metaMinutos = disponibilidade[diaDaSemana(hoje)];
  const blocos = sugerirBlocos({
    hoje,
    metaMinutos,
    minutosFeitos: resumo.hoje / 60,
    temRevisaoDevida: revisoes.length > 0,
    disciplinas: disciplinas.map((d) => {
      const t = tempos.get(d.id);
      return {
        ...d,
        segundosTotal: t?.segundos_total ?? 0,
        segundosHoje: t?.segundos_hoje ?? 0,
        estudouOntem: t?.estudou_ontem ?? false,
      };
    }),
  });

  return (
    <div className="space-y-6">
      <Cabecalho hoje={hoje} dataProva={concurso.data_prova} />
      <PainelHoje
        hoje={hoje}
        disciplinas={disciplinas.map((d) => ({
          id: d.id,
          nome: d.nome,
          bloco: d.bloco,
          topicos: d.topicos.map((t) => ({ id: t.id, titulo: t.titulo })),
        }))}
        estadoInicial={estadoInicial}
        resumo={resumo}
        metaMinutos={metaMinutos}
        metaSemanaMinutos={disponibilidade.reduce((a, b) => a + b, 0)}
        revisoes={revisoes}
        blocos={blocos}
        treino={treinoDoDia(hoje, concurso.data_prova)}
      />
    </div>
  );
}

function Cabecalho({ hoje, dataProva }: { hoje: string; dataProva: string | null }) {
  const faltam = dataProva ? diasEntre(hoje, dataProva) : -1;
  const fase = faseEm(hoje, dataProva);
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm text-slate-500 first-letter:uppercase">{dataPorExtenso(hoje)}</p>
        <h1 className="text-2xl font-semibold text-slate-900">Hoje</h1>
      </div>
      {faltam >= 0 && (
        <p className="text-right text-sm text-slate-500">
          <span className="text-2xl font-semibold text-slate-900">{faltam}</span>{" "}
          {faltam === 1 ? "dia" : "dias"} até a prova
          <br />
          Fase {fase.numero}: {fase.nome.toLowerCase()}
        </p>
      )}
    </div>
  );
}
