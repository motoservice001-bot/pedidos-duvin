import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, TrendingUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/admin/vendas")({
  head: () => ({
    meta: [
      { title: "Vendas | Pontello Duvin" },
      {
        name: "description",
        content: "Área de vendas do painel administrativo da loja Pontello Duvin.",
      },
      { property: "og:title", content: "Vendas | Pontello Duvin" },
      {
        property: "og:description",
        content: "Área de vendas do painel administrativo da loja Pontello Duvin.",
      },
    ],
  }),
  component: VendasPage,
});

function VendasPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
              <TrendingUp className="h-5 w-5 text-gold" />
            </span>
            <div>
              <h1 className="font-serif text-2xl tracking-tight">Vendas</h1>
              <p className="text-sm text-muted-foreground">
                Acompanhamento das vendas da loja Pontello Duvin.
              </p>
            </div>
          </div>
          <Badge variant="outline">Em preparação</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Card>
          <CardHeader>
            <CardTitle>Esta área ainda está em preparação</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              Aqui entrarão as informações de vendas — volumes, valores e histórico por período.
              Enquanto isso, os pedidos já realizados podem ser consultados no painel.
            </p>
            <Button variant="outline" asChild>
              <Link to="/admin">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Voltar ao Painel de Pedidos
              </Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
