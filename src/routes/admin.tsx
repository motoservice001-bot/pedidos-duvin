import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FileDown, LogOut } from "lucide-react";
import { z } from "zod";

import { AppSidebar } from "@/components/app-sidebar";
import { BellAlert } from "@/components/bell-alert";
import { LoginGate } from "@/components/login-gate";
import { sair } from "@/lib/auth.functions";
import { encerrarSessao, tocarSessao } from "@/lib/login-log";
import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const searchSchema = z.object({
  site: z.string().optional(),
  order: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#1a1a1a" },
    ],
  }),
  validateSearch: (s) => searchSchema.parse(s),
  component: AdminLayout,
});

function AdminLayout() {
  const sairFn = useServerFn(sair);
  const queryClient = useQueryClient();
  useEffect(() => {
    tocarSessao();
    const t = setInterval(tocarSessao, 30000);
    const aoEsconder = () => tocarSessao();
    document.addEventListener("visibilitychange", aoEsconder);
    window.addEventListener("pagehide", aoEsconder);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", aoEsconder);
      window.removeEventListener("pagehide", aoEsconder);
    };
  }, []);
  const sairDoApp = async () => {
    encerrarSessao();
    await sairFn();
    queryClient.clear();
    await queryClient.invalidateQueries({ queryKey: ["acesso"] });
  };
  return (
    <LoginGate>
    <SidebarProvider className="admin-shell">
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b border-border bg-background/90 px-3 backdrop-blur print:hidden">
          <SidebarTrigger className="-ml-1" />
          <span className="mr-auto text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Área administrativa
          </span>
          <BellAlert />
          <button
            type="button"
            onClick={gerarPdf}
            className="inline-flex items-center gap-2 rounded-md border border-gold/50 bg-gold/10 px-3 py-1.5 text-sm font-medium hover:bg-gold/20"
          >
            <FileDown className="h-4 w-4 text-gold" />
            Gerar PDF
          </button>
          <button
            type="button"
            onClick={sairDoApp}
            title="Sair do ERP"
            className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-muted/50"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </header>
        <div id="admin-content" className="flex min-h-0 flex-1 flex-col">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
    </LoginGate>
  );
}

async function gerarPdf() {
  const el = document.getElementById("admin-content");
  if (!el) return;
  const { gerarPdfDoElemento } = await import("@/lib/gerar-pdf");
  const pagina = (document.title.split("|")[0] ?? "Relatorio").trim() || "Relatorio";
  const hoje = new Date().toLocaleDateString("pt-BR").replaceAll("/", "-");
  await gerarPdfDoElemento(el, `${pagina} ${hoje}.pdf`);
}
