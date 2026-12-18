import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FileDown } from "lucide-react";
import { z } from "zod";

import { AppSidebar } from "@/components/app-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const searchSchema = z.object({
  site: z.string().optional(),
  order: z.string().optional(),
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
  return (
    <SidebarProvider className="admin-shell">
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b border-border bg-background/90 px-3 backdrop-blur print:hidden">
          <SidebarTrigger className="-ml-1" />
          <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Área administrativa
          </span>
          <button
            type="button"
            onClick={gerarPdf}
            className="ml-auto inline-flex items-center gap-2 rounded-md border border-gold/50 bg-gold/10 px-3 py-1.5 text-sm font-medium hover:bg-gold/20"
          >
            <FileDown className="h-4 w-4 text-gold" />
            Gerar PDF
          </button>
        </header>
        <div id="admin-content" className="flex min-h-0 flex-1 flex-col">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function gerarPdf() {
  const el = document.getElementById("admin-content");
  if (!el) return;
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: "#ffffff" });
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgW = pageW - 20;
  const imgH = (canvas.height * imgW) / canvas.width;
  const img = canvas.toDataURL("image/png");
  let y = 10;
  let remaining = imgH;
  pdf.addImage(img, "PNG", 10, y, imgW, imgH);
  remaining -= pageH - 20;
  while (remaining > 0) {
    y -= pageH - 20;
    pdf.addPage();
    pdf.addImage(img, "PNG", 10, y, imgW, imgH);
    remaining -= pageH - 20;
  }
  const pagina = (document.title.split("|")[0] ?? "Relatorio").trim() || "Relatorio";
  const hoje = new Date().toLocaleDateString("pt-BR").replaceAll("/", "-");
  pdf.save(`${pagina} ${hoje}.pdf`);
}
