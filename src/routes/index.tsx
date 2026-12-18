import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  CreditCard,
  FileText,
  Inbox,
  ShoppingBag,
  Users,
  Wallet,
} from "lucide-react";

import heroSite from "@/assets/hero-site.jpg";
import { InstallAppButton } from "@/components/install-app-button";
import { logoPontello as logo } from "@/assets/logo";

export const Route = createFileRoute("/")({
  // A página sempre abre no Dashboard (após o login, se necessário).
  beforeLoad: () => {
    throw redirect({ to: "/admin/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "ERP | Loja Pontello Du Vin" },
      {
        name: "description",
        content:
          "ERP da Loja Pontello Du Vin: pedidos, vendas, pagamentos, relatórios e financeiro em um só painel.",
      },
      { property: "og:title", content: "ERP | Loja Pontello Du Vin" },
      {
        property: "og:description",
        content:
          "Pedidos, vendas, pagamentos, relatórios e financeiro da Pontello Du Vin em um só painel.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const modulos = [
  { icon: BarChart3, titulo: "Dashboard", texto: "Gráfico de vendas e indicadores do período" },
  { icon: ShoppingBag, titulo: "Pedidos", texto: "Pedidos recentes, etiquetas e relatórios" },
  { icon: CreditCard, titulo: "Pagamentos", texto: "Cartão, PIX e boleto, com pendências sinalizadas" },
  { icon: Wallet, titulo: "Financeiro", texto: "Faturamento, ticket médio e taxas de processamento" },
  { icon: Users, titulo: "Clientes", texto: "Cadastro e histórico de compras" },
  { icon: Inbox, titulo: "Inbox", texto: "Mensagens dos clientes com alerta sonoro" },
];

function Index() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-neutral-950 text-white">
      <div
        className="absolute inset-0 bg-cover bg-center opacity-45"
        style={{ backgroundImage: `url(${heroSite})` }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/45 to-black/85"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col px-6 py-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src={logo} alt="Pontello Du Vin" className="h-20 w-20 rounded-full border border-gold/50 object-cover" />
            <div className="leading-tight">
              <p className="font-serif text-lg font-semibold tracking-wide">Pontello Duvin</p>
              <p className="text-[10px] uppercase tracking-[0.28em] text-white/60">
                Área administrativa
              </p>
            </div>
          </div>
          <span className="hidden rounded-full border border-gold/50 bg-black/30 px-3 py-1 text-xs font-medium tracking-wide text-gold sm:inline">
            ERP
          </span>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center py-14 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-gold">
            Gestão da loja
          </p>
          <h1 className="mt-4 max-w-2xl font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            ERP para a operação da sua loja
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/80">
            Foco na operação da loja: <strong className="text-white">pedidos, vendas,
            pagamentos, relatórios e financeiro</strong> — tudo em um só painel, com os dados
            atualizados da Loja Pontello Duvin.
          </p>

          <Link
            to="/admin/dashboard"
            className="group mt-9 inline-flex items-center gap-2 rounded-full bg-gold px-8 py-3.5 text-sm font-semibold tracking-wide text-gold-foreground shadow-xl shadow-black/40 transition hover:bg-gold/90"
          >
            Entrar na área administrativa
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <div className="mt-4">
            <InstallAppButton />
          </div>

          <div className="mt-14 grid w-full max-w-4xl gap-3 text-left sm:grid-cols-2 lg:grid-cols-3">
            {modulos.map((m) => (
              <div
                key={m.titulo}
                className="rounded-2xl border border-white/12 bg-white/[0.06] p-4 backdrop-blur-md transition hover:border-gold/40 hover:bg-white/[0.09]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/15">
                  <m.icon className="h-5 w-5 text-gold" />
                </span>
                <p className="mt-3 font-serif text-base font-semibold">{m.titulo}</p>
                <p className="mt-1 text-sm leading-relaxed text-white/70">{m.texto}</p>
              </div>
            ))}
          </div>

          <p className="mt-10 inline-flex items-center gap-2 text-xs text-white/55">
            <FileText className="h-3.5 w-3.5 text-gold/80" />
            Relatórios em PDF gerados direto de cada tela
          </p>
        </main>

        <footer className="flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-5 text-xs text-white/50 sm:flex-row">
          <span>Loja Pontello Du Vin</span>
          <a
            href="https://www.pontelloduvin.com.br/"
            target="_blank"
            rel="noopener noreferrer"
            className="transition hover:text-gold"
          >
            pontelloduvin.com.br
          </a>
        </footer>
      </div>
    </div>
  );
}
