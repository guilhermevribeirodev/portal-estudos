export function EmBreve({ titulo, etapa, descricao }: { titulo: string; etapa: number; descricao: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-900">{titulo}</h1>
      <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-8">
        <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">Etapa {etapa}</p>
        <p className="mt-2 text-sm text-slate-600">{descricao}</p>
      </div>
    </div>
  );
}
