import { createFileRoute, Outlet } from "@tanstack/react-router";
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
        </header>
        <div className="flex min-h-0 flex-1 flex-col">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
