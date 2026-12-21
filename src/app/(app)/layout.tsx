import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { Esqueleto, Vazio } from "@/components/ui";
import { bancoAtualizado, buscarConcursoAtivo } from "@/lib/dados";
import { createClient } from "@/lib/supabase/server";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen">
      <Sidebar
        concurso={
          <Suspense fallback={<p className="mt-1 h-3 w-24 animate-pulse rounded bg-slate-100" />}>
            <NomeDoConcurso />
          </Suspense>
        }
        usuario={
          <Suspense fallback={<p className="h-4 w-32 animate-pulse rounded bg-slate-100" />}>
            <UsuarioLogado />
          </Suspense>
        }
      />
      <main className="min-w-0 flex-1 px-10 py-8">
        <Suspense fallback={<Esqueleto alturas={["h-28", "h-64"]} />}>
          <ExigirBancoAtualizado>{children}</ExigirBancoAtualizado>
        </Suspense>
      </main>
    </div>
  );
}

/** Confere a sessão no servidor (além do proxy) e mostra o e-mail do usuário. */
async function UsuarioLogado() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return <p className="truncate text-xs text-slate-500">{String(data.claims.email ?? "")}</p>;
}

async function NomeDoConcurso() {
  const concurso = await buscarConcursoAtivo();
  return <p className="truncate text-xs text-slate-500">{concurso?.nome ?? "Nenhum concurso ativo"}</p>;
}

/** O código é publicado sozinho, mas as migrations são rodadas à mão: avisa quando falta uma. */
async function ExigirBancoAtualizado({ children }: { children: ReactNode }) {
  if (await bancoAtualizado()) return children;
  return (
    <Vazio titulo="Falta atualizar o banco">
      <p>
        Esta versão do portal precisa da migration mais recente. No Supabase, abra SQL Editor, clique em New query, cole
        o último arquivo da pasta <code>supabase/migrations</code> e clique em Run. Depois recarregue esta página.
      </p>
      <p className="mt-2">Nada foi perdido: suas sessões continuam guardadas, inclusive uma que esteja rodando.</p>
    </Vazio>
  );
}
