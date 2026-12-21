export function LegendaFeitoPrevisto({ feito, previsto }: { feito: string; previsto: string | null }) {
  if (!previsto) return null;
  return (
    <p className="flex shrink-0 gap-4 text-xs text-slate-600">
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-sm bg-indigo-600" />
        {feito}
      </span>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="h-0.5 w-3 bg-slate-900" />
        {previsto}
      </span>
    </p>
  );
}
