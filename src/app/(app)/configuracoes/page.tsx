import { Suspense } from "react";
import { Secao } from "@/components/ui";
import { buscarConcursoAtivo, buscarDisciplinas, buscarDisponibilidade } from "@/lib/dados";
import { FormConcurso, FormDisponibilidade, ImportarRoadmap } from "./formularios";

export default function ConfiguracoesPage() {
  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Configurações</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const [concurso, minutos] = await Promise.all([buscarConcursoAtivo(), buscarDisponibilidade()]);
  const disciplinas = concurso ? await buscarDisciplinas(concurso.id) : [];

  return (
    <>
      <Secao
        titulo="Disponibilidade semanal"
        descricao="Horas de estudo por dia. A meta diária da tela Hoje vem daqui."
      >
        <FormDisponibilidade minutos={minutos} />
      </Secao>

      {concurso && (
        <Secao titulo={concurso.nome} descricao={[concurso.cargo, concurso.banca].filter(Boolean).join(" · ")}>
          <FormConcurso
            concurso={concurso}
            disciplinas={disciplinas.map((d) => ({
              id: d.id,
              nome: d.nome,
              bloco: d.bloco,
              peso: d.peso,
              topicos: d.topicos.length,
            }))}
          />
        </Secao>
      )}

      <Secao
        titulo={concurso ? "Importar roadmap" : "Comece importando o roadmap"}
        descricao="Disciplinas e tópicos do edital, no formato descrito em docs/SPEC.md."
      >
        <ImportarRoadmap temConcurso={Boolean(concurso)} />
      </Secao>
    </>
  );
}
