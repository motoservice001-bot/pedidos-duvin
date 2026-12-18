import { createFileRoute, Link } from "@tanstack/react-router";

import heroSite from "@/assets/hero-site.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pedidos do Site | Loja Pontello Du Vin" },
      {
        name: "description",
        content:
          "Pedidos do Site para consultar pedidos recentes, dados dos clientes e detalhes de pagamento da loja Pontello Du Vin.",
      },
      { property: "og:title", content: "Pedidos do Site | Loja Pontello Du Vin" },
      {
        property: "og:description",
        content:
          "Consulte pedidos recentes, endereços de entrega e movimentação financeira da Pontello Du Vin.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div
      className="relative flex min-h-screen items-center justify-center bg-fixed bg-cover bg-center px-6"
      style={{ backgroundImage: `url(${heroSite})` }}
    >
      <div className="absolute inset-0 bg-foreground/25" aria-hidden="true" />
      <div className="relative z-10 max-w-md text-center">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-background">
          Pontello Duvin
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-background/75">
          Acesse a área administrativa para consultar pedidos recentes e detalhes dos clientes da sua
          loja
        </p>
        <div className="mx-auto mt-6 max-w-sm rounded-xl border border-gold/50 bg-black/35 px-5 py-4 backdrop-blur-sm">
          <p className="font-serif text-lg font-semibold tracking-wide text-gold">ERP leve</p>
          <p className="mt-1 text-sm leading-relaxed text-background/90">
            Foco na operação da loja: pedidos, vendas, pagamentos, relatórios e financeiro.
          </p>
        </div>
        <Link
          to="/admin/dashboard"
          className="mt-8 inline-flex items-center justify-center rounded-md bg-gold px-6 py-2.5 text-sm font-medium tracking-wide text-gold-foreground shadow-lg transition-colors hover:bg-gold/90"
        >
          Entrar Área Administrativa do site
        </Link>
      </div>
    </div>
  );
}
