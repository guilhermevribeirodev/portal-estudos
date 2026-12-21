"use client";

export default function Erro({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-6">
      <p className="text-base font-semibold text-red-800">Algo deu errado ao carregar esta tela.</p>
      <p className="mt-2 text-sm text-red-700">
        Seus dados estão guardados. Confira a internet e tente de novo; se continuar, veja se o projeto do Supabase está
        ativo (o plano gratuito pausa projetos sem uso).
      </p>
      <p className="mt-2 font-mono text-xs text-red-700">{error.digest ?? error.message}</p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
      >
        Tentar de novo
      </button>
    </div>
  );
}
