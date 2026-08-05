import { createFileRoute, Link } from "@tanstack/react-router";

import heroAdega from "@/assets/hero-adega.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pedidos DuVin | Painel de pedidos Pontello Du Vin" },
      {
        name: "description",
        content:
          "Painel Pontello Du Vin para consultar pedidos recentes, dados dos clientes e detalhes de pagamento da loja.",
      },
      { property: "og:title", content: "Pedidos DuVin | Painel de pedidos Pontello Du Vin" },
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
      style={{ backgroundImage: `url(${heroAdega})` }}
    >
      <div className="absolute inset-0 bg-foreground/40" aria-hidden="true" />
      <div className="relative z-10 max-w-md text-center">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-background">
          Pedidos DuVin
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-background/75">
          Acesse a área administrativa para consultar pedidos recentes e detalhes dos clientes da sua
          loja Wix.
        </p>
        <Link
          to="/admin"
          className="mt-8 inline-flex items-center justify-center rounded-md bg-gold px-6 py-2.5 text-sm font-medium tracking-wide text-gold-foreground shadow-lg transition-colors hover:bg-gold/90"
        >
          Abrir painel de pedidos
        </Link>
      </div>
    </div>
  );
}
