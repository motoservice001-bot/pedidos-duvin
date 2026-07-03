import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-md text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Pedidos Pontel</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Acesse a área administrativa para consultar pedidos recentes e detalhes dos clientes da sua loja Wix.
        </p>
        <Link
          to="/admin"
          className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Abrir painel de pedidos
        </Link>
      </div>
    </div>
  );
}
