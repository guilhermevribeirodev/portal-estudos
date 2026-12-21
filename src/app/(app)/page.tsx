import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { dataPorExtenso, diaDaSemanaLocal, diasAte, formatarMinutos, nomeDoDia } from "@/lib/datas";

const DATA_PROVA = "2027-04-18";

export default function HojePage() {
  return (
    <Suspense fallback={<EsqueletoHoje />}>
      <ConteudoHoje />
    </Suspense>
  );
}

async function ConteudoHoje() {
  const supabase = await createClient();
  const dia = diaDaSemanaLocal();
  const { data: disp, error } = await supabase
    .from("disponibilidade")
    .select("minutos")
    .eq("dia_semana", dia)
    .maybeSingle();

  const meta = disp?.minutos ?? 0;
  const faltam = diasAte(DATA_PROVA);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-slate-500 first-letter:uppercase">
          {nomeDoDia(dia)}, {dataPorExtenso()}
        </p>
        <h1 className="text-2xl font-semibold text-slate-900">Hoje</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Cartao rotulo="Meta de hoje" valor={formatarMinutos(meta)} />
        <Cartao rotulo="Estudado hoje" valor="0h" />
        <Cartao rotulo="Dias até a prova" valor={String(faltam)} />
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Não consegui ler o banco: {error.message}. Confira se a migration foi aplicada.
        </p>
      )}

      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8">
        <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">Etapa 3</p>
        <p className="mt-2 text-sm text-slate-600">O cronômetro entra aqui.</p>
      </div>
    </div>
  );
}

function Cartao({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{rotulo}</p>
      <p className="mt-1 text-3xl font-semibold text-slate-900">{valor}</p>
    </div>
  );
}

function EsqueletoHoje() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Hoje</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ))}
      </div>
    </div>
  );
}
