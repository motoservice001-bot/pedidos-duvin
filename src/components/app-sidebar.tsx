import { Link, useRouterState } from "@tanstack/react-router";
import { ExternalLink, Inbox, LayoutDashboard, Megaphone, TrendingUp, Users, Wine } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const navItems = [
  { title: "Painel de Pedidos", url: "/admin", icon: LayoutDashboard },
  { title: "Marketing", url: "/admin/marketing", icon: Megaphone },
  { title: "Vendas", url: "/admin/vendas", icon: TrendingUp },
  { title: "Clientes e Leads", url: "/admin/clientes", icon: Users },
  { title: "Inbox", url: "/admin/inbox", icon: Inbox },
] as const;

const sectionRoots = ["/admin/marketing", "/admin/vendas", "/admin/clientes", "/admin/inbox"];

function isActive(currentPath: string, url: string) {
  if (url === "/admin") {
    const inAnotherSection = sectionRoots.some(
      (root) => currentPath === root || currentPath.startsWith(`${root}/`),
    );
    return !inAnotherSection && (currentPath === "/admin" || currentPath.startsWith("/admin/"));
  }
  return currentPath === url || currentPath.startsWith(`${url}/`);
}

export function AppSidebar() {
  const currentPath = useRouterState({
    select: (router) => router.location.pathname,
  });

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border py-4">
        <div className="flex items-center gap-2 px-1">
          <Wine className="h-5 w-5 shrink-0 text-gold" />
          <div className="grid leading-tight group-data-[collapsible=icon]:hidden">
            <span className="font-serif text-base text-sidebar-foreground">Pontello Duvin</span>
            <span className="text-[10px] uppercase tracking-[0.22em] text-sidebar-foreground/50">
              Área administrativa
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navegação</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(currentPath, item.url)}
                    tooltip={item.title}
                    className="data-[active=true]:bg-sidebar-accent data-[active=true]:text-gold"
                  >
                    <Link to={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Voltar ao site">
              <a
                href="https://www.pontelloduvin.com.br/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink />
                <span>pontelloduvin.com.br</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
