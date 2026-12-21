"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Janela modal nativa: prende o foco, fecha com Esc e devolve o foco a quem a abriu. */
export function Dialogo({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    dialogo?.showModal();
    return () => dialogo?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      className="m-auto w-full max-w-2xl rounded-2xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/40"
    >
      <h2 className="text-lg font-semibold">{titulo}</h2>
      <div className="mt-4">{children}</div>
    </dialog>
  );
}
