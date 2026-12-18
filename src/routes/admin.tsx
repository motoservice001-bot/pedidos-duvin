import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FileDown, LogOut } from "lucide-react";
import { z } from "zod";

import { logoPontelloPB } from "@/assets/logo";
import { AppSidebar } from "@/components/app-sidebar";
import { BellAlert } from "@/components/bell-alert";
import { LoginGate } from "@/components/login-gate";
import { sair } from "@/lib/auth.functions";
import { encerrarSessao, tocarSessao } from "@/lib/login-log";
import React, { useEffect, useState } from "react";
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
  // Sidebar igual ao suahospedagem.srv.br: recolhido em faixa de ícones,
  // expande ao passar o mouse e recolhe ao sair.
  const [sidebarAberto, setSidebarAberto] = useState(false);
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
    <SidebarProvider className="admin-shell" open={sidebarAberto} onOpenChange={setSidebarAberto} style={{ "--sidebar-width-icon": "4rem" } as React.CSSProperties}>
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b-2 border-gold/60 bg-gradient-to-r from-neutral-950 via-neutral-900 to-neutral-800 px-4 text-white shadow-md print:hidden">
          <SidebarTrigger className="-ml-1 h-12 w-12 shrink-0 text-white hover:bg-white/10 hover:text-gold [&_svg]:h-8 [&_svg]:w-8" />
          <img
            src={logoPontelloPB}
            alt="Pontello Du Vin"
            className="h-11 w-11 shrink-0 rounded-full border border-gold/60 object-cover"
          />
          <div className="mr-auto min-w-0 leading-tight">
            <p className="truncate font-serif text-lg font-semibold tracking-wide">
              Pontello Du Vin <span className="text-gold">· ERP</span>
            </p>
            <p className="truncate text-[10px] uppercase tracking-[0.28em] text-white/55">
              Área administrativa — {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
            </p>
          </div>
          <BellAlert />
          <button
            type="button"
            onClick={gerarPdf}
            className="hidden items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-semibold text-gold-foreground shadow transition hover:bg-gold/90 sm:inline-flex"
          >
            <FileDown className="h-4 w-4" />
            Gerar PDF
          </button>
          <button
            type="button"
            onClick={sairDoApp}
            title="Sair do ERP"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-2 text-sm text-white/85 transition hover:border-gold/60 hover:text-gold"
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
