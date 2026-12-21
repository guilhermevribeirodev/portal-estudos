"use client";

export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-6">
      <p className="text-base font-semibold text-red-800">Algo deu errado ao carregar esta tela.</p>
      <p className="mt-2 font-mono text-sm text-red-700">{error.message}</p>
      <p className="mt-2 text-sm text-red-700">
        Se a mensagem fala de uma função ou tabela que não existe, confira se todas as migrations foram aplicadas
        no SQL Editor do Supabase.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
      >
        Tentar de novo
      </button>
    </div>
  );
}
