import { Link, useRouterState } from "@tanstack/react-router";

import { logoPontello as logo } from "@/assets/logo";
import {
  ChevronRight,
  ExternalLink,
  FileBarChart,
  Inbox,
  LineChart,
  Menu,
  LayoutDashboard,
  Megaphone,
  Settings,
  TrendingUp,
  Users,
  Wine,
} from "lucide-react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";

type SubItem = { title: string; url: string; hash?: string };
type NavItem = { title: string; url: string; icon: typeof LayoutDashboard; subItems?: SubItem[] };

const navItems: NavItem[] = [
  { title: "Dashboard", url: "/admin/dashboard", icon: LineChart },
  {
    title: "Painel de Pedidos",
    url: "/admin",
    icon: LayoutDashboard,
    subItems: [
      { title: "Pedidos", url: "/admin" },
      { title: "Resumo de pedidos", url: "/admin/resumo" },
    ],
  },
  {
    title: "Marketing",
    url: "/admin/marketing",
    icon: Megaphone,
    subItems: [
      { title: "Visão geral", url: "/admin/marketing" },
      { title: "Cupons", url: "/admin/marketing", hash: "cupons" },
      { title: "Canais de venda", url: "/admin/canais" },
    ],
  },
  {
    title: "Vendas",
    url: "/admin/vendas",
    icon: TrendingUp,
    subItems: [
      { title: "Visão geral", url: "/admin/vendas" },
      { title: "Faturamento por dia", url: "/admin/vendas", hash: "faturamento" },
      { title: "Produtos mais vendidos", url: "/admin/vendas", hash: "produtos" },
      { title: "Melhores clientes", url: "/admin/vendas", hash: "clientes" },
      { title: "Situação do pagamento", url: "/admin/vendas", hash: "pagamentos" },
    ],
  },
  { title: "Clientes e Leads", url: "/admin/clientes", icon: Users },
  {
    title: "Análises",
    url: "/admin/analise",
    icon: LineChart,
    subItems: [
      { title: "Destaques", url: "/admin/analise", hash: "destaques" },
      { title: "Análises em tempo real", url: "/admin/analise", hash: "tempo-real" },
      { title: "Visão geral do tráfego", url: "/admin/analise", hash: "trafego" },
      { title: "Comportamento", url: "/admin/analise", hash: "comportamento" },
      { title: "Marketing", url: "/admin/analise", hash: "marketing" },
      { title: "Gravações de sessões", url: "/admin/analise", hash: "gravacoes" },
      { title: "Insights e comparações", url: "/admin/analise", hash: "insights" },
      { title: "Todos os relatórios", url: "/admin/analise", hash: "relatorios" },
    ],
  },
  { title: "Inbox - Msg de clientes", url: "/admin/inbox", icon: Inbox },
  {
    title: "Relatórios",
    url: "/admin/relatorio/resumo-geral",
    icon: FileBarChart,
    subItems: [
      { title: "Resumo geral", url: "/admin/relatorio/resumo-geral" },
      { title: "Vendas por dia", url: "/admin/relatorio/vendas-por-dia" },
      { title: "Faturamento e financeiro", url: "/admin/relatorio/faturamento" },
      { title: "Situação do pagamento", url: "/admin/relatorio/pagamentos" },
      { title: "Pagamentos pendentes", url: "/admin/relatorio/pagamentos-pendentes" },
      { title: "Formas de pagamento", url: "/admin/relatorio/formas-pagamento" },
      { title: "Produtos mais vendidos", url: "/admin/relatorio/produtos-mais-vendidos" },
      { title: "Melhores clientes", url: "/admin/relatorio/melhores-clientes" },
      { title: "Pedidos cancelados", url: "/admin/relatorio/pedidos-cancelados" },
      { title: "Cupons e descontos", url: "/admin/relatorio/cupons-e-descontos" },
      { title: "Canais de venda", url: "/admin/relatorio/canais-de-venda" },
      { title: "Clientes novos e recorrentes", url: "/admin/relatorio/clientes-novos-e-recorrentes" },
    ],
  },
  { title: "Configurações", url: "/admin/configuracoes", icon: Settings },
];

const sectionRoots = ["/admin/dashboard", "/admin/marketing", "/admin/vendas", "/admin/clientes", "/admin/analise", "/admin/inbox", "/admin/configuracoes", "/admin/relatorio"];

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
  const { setOpen, setOpenMobile, isMobile, toggleSidebar, open } = useSidebar();

  return (
    <Sidebar
      collapsible="icon"
      onMouseEnter={() => {
        if (!isMobile) setOpen(true);
      }}
      onMouseLeave={() => {
        if (!isMobile) setOpen(false);
      }}
    >
      <SidebarHeader className="border-b border-sidebar-border py-3">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={open ? "Fechar menu lateral" : "Abrir menu lateral"}
          title={open ? "Fechar menu lateral" : "Abrir menu lateral"}
          className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg text-sidebar-foreground transition hover:bg-sidebar-accent hover:text-gold"
        >
          <Menu className="h-6 w-6" />
        </button>
        <div className="flex items-center gap-2 px-1">
          <img src={logo} alt="Pontello Duvin" className="h-9 w-9 shrink-0 rounded-full border border-gold/50 object-cover" />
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
              {navItems.map((item) => {
                const active = isActive(currentPath, item.url);
                if (!item.subItems) {
                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.title}
                        className="data-[active=true]:bg-sidebar-accent data-[active=true]:text-gold"
                      >
                        <Link to={item.url} onClick={() => { if (isMobile) setOpenMobile(false); else setOpen(false); }}>
                          <item.icon />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                }
                return (
                  <Collapsible
                    key={item.url}
                    asChild
                    defaultOpen={active}
                    className="group/collapsible"
                  >
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                          isActive={active}
                          tooltip={item.title}
                          className="data-[active=true]:bg-sidebar-accent data-[active=true]:text-gold"
                        >
                          <item.icon />
                          <span>{item.title}</span>
                          <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {item.subItems.map((sub) => (
                            <SidebarMenuSubItem key={`${sub.url}#${sub.hash ?? ""}`}>
                              <SidebarMenuSubButton asChild>
                                <Link to={sub.url} hash={sub.hash} onClick={() => { if (isMobile) setOpenMobile(false); else setOpen(false); }}>
                                  <span>{sub.title}</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          ))}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                );
              })}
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
                <span>Voltar ao site</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
