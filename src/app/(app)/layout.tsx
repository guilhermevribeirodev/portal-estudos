import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { createClient } from "@/lib/supabase/server";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen">
      <Sidebar
        usuario={
          <Suspense fallback={<p className="h-4 w-32 animate-pulse rounded bg-slate-100" />}>
            <UsuarioLogado />
          </Suspense>
        }
      />
      <main className="flex-1 px-10 py-8">{children}</main>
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
