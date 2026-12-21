import { Suspense } from "react";
import { Esqueleto, Secao } from "@/components/ui";
import { buscarConcursos, buscarDisciplinas, buscarDisponibilidade } from "@/lib/dados";
import { FormConcurso, FormDisponibilidade, ImportarRoadmap, OutrosConcursos } from "./formularios";

export default function ConfiguracoesPage() {
  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Configurações</h1>
      <Suspense fallback={<Esqueleto alturas={["h-48", "h-96"]} />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const [concursos, minutos] = await Promise.all([buscarConcursos(), buscarDisponibilidade()]);
  const concurso = concursos.find((c) => c.ativo);
  const outros = concursos.filter((c) => !c.ativo);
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
        <Secao key={concurso.id} titulo={concurso.nome} descricao={[concurso.cargo, concurso.banca].filter(Boolean).join(" · ")}>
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

      {outros.length > 0 && (
        <Secao titulo="Outros concursos" descricao="O portal mostra só o concurso ativo. Os outros ficam guardados.">
          <OutrosConcursos concursos={outros} />
        </Secao>
      )}
    </>
  );
}
