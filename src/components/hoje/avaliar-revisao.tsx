"use client";

import { useState, useTransition } from "react";
import { avaliarRevisao } from "@/app/(app)/roadmap/actions";
import { Mensagem, classeBotaoSecundario } from "@/components/ui";

const NOTAS = [
  { valor: "nao_sei", rotulo: "Não sei", efeito: "Recomeça o ciclo: próxima revisão amanhã" },
  { valor: "parcial", rotulo: "Parcial", efeito: "Segue para a próxima revisão" },
  { valor: "domino", rotulo: "Domino", efeito: "Segue; duas notas assim no fim do ciclo dominam o tópico" },
] as const;

export function AvaliarRevisao({ revisaoId, aoAvaliar }: { revisaoId: string; aoAvaliar?: () => void }) {
  const [erro, setErro] = useState<string>();
  const [enviando, iniciar] = useTransition();

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {NOTAS.map((n) => (
          <button
            key={n.valor}
            type="button"
            title={n.efeito}
            disabled={enviando}
            onClick={() =>
              iniciar(async () => {
                const r = await avaliarRevisao(revisaoId, n.valor);
                setErro(r.erro);
                if (!r.erro) aoAvaliar?.();
              })
            }
            className={classeBotaoSecundario}
          >
            {n.rotulo}
          </button>
        ))}
      </div>
      <Mensagem erro={erro} />
    </div>
  );
}
