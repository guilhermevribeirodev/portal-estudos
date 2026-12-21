import Link from "next/link";
import { Vazio, classeBotao } from "@/components/ui";

export function SemConcurso() {
  return (
    <Vazio titulo="Falta importar o roadmap">
      <p>Importe as disciplinas e os tópicos do edital para começar.</p>
      <Link href="/configuracoes" className={`${classeBotao} mt-4 inline-block`}>
        Ir para Configurações
      </Link>
    </Vazio>
  );
}
