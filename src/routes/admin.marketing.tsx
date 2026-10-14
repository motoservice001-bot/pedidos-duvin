import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Megaphone } from "lucide-react";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Kpi, RangeFilter, formatBRL, toIsoEnd, toIsoStart } from "@/components/range-filter";
import { getMarketingData } from "@/lib/wix.functions";

const search = z.object({ from: z.string().optional(), to: z.string().optional() });

export const Route = createFileRoute("/admin/marketing")({
  head: () => ({
    meta: [
      { title: "Marketing | Pontello Duvin" },
      { name: "description", content: "Cupons, descontos e clientes da loja Pontello Duvin a partir do Wix." },
      { property: "og:title", content: "Marketing | Pontello Duvin" },
      { property: "og:description", content: "Cupons, descontos e clientes da loja Pontello Duvin a partir do Wix." },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: MarketingPage,
});

const channelLabel: Record<string, string> = { WEB: "Site", POS: "Loja física", OTHER_PLATFORM: "Outra plataforma", BACKOFFICE_MERCHANT: "Painel Wix" };

function MarketingPage() {
  const { from, to } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const fn = useServerFn(getMarketingData);
  const q = useQuery({
    queryKey: ["wix", "marketing", from ?? "", to ?? ""],
    queryFn: () => fn({ data: { from: toIsoStart(from), to: toIsoEnd(to) } }),
  });
  const m = q.data?.data;
  const totalCustomers = m ? m.newCustomers + m.returningCustomers : 0;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
              <Megaphone className="h-5 w-5 text-gold" />
            </span>
            <div>
              <h1 className="font-serif text-2xl tracking-tight">Marketing</h1>
              <p className="text-sm text-muted-foreground">Cupons, descontos e clientes da loja no Wix.</p>
            </div>
          </div>
          <RangeFilter from={from} to={to} onChange={(f, t) => navigate({ search: { from: f, to: t }, replace: true })} />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {q.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {q.data?.error && <p className="text-sm text-destructive">{q.data.error.message} — {q.data.error.detail}</p>}
        {m && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Kpi label="Pedidos com desconto" value={`${m.ordersWithDiscount} / ${m.ordersCount}`} />
              <Kpi label="Total em descontos" value={formatBRL(m.totalDiscount)} />
              <Kpi label="Vendas com desconto" value={formatBRL(m.revenueWithDiscount)} />
              <Kpi
                label="Clientes que voltaram"
                value={String(m.returningCustomers)}
                hint={`${m.newCustomers} compraram uma vez${totalCustomers ? ` · ${Math.round((m.returningCustomers / totalCustomers) * 100)}% recorrentes` : ""}`}
              />
            </div>

            <Card id="cupons" className="scroll-mt-6">
              <CardHeader><CardTitle>Cupons</CardTitle></CardHeader>
              <CardContent>
                {m.couponsError && (
                  <p className="mb-3 text-sm text-muted-foreground">
                    Não foi possível ler a lista de cupons do Wix ({m.couponsError.message}). Mostrando apenas os cupons usados nos pedidos.
                  </p>
                )}
                {m.coupons.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum cupom encontrado.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-left text-muted-foreground">
                        <tr><th>Cupom</th><th>Código</th><th>Desconto</th><th>Situação</th><th className="text-right">Usos</th><th className="text-right">Vendas</th><th className="text-right">Desconto dado</th></tr>
                      </thead>
                      <tbody>
                        {m.coupons.map((c) => (
                          <tr key={c.id} className="border-t">
                            <td className="py-1.5">{c.name}</td>
                            <td className="font-mono">{c.code}</td>
                            <td>{c.discount}</td>
                            <td>{c.expired ? <Badge variant="outline">Expirado</Badge> : c.active ? <Badge>Ativo</Badge> : <Badge variant="secondary">Inativo</Badge>}</td>
                            <td className="text-right">{c.timesUsed}{c.usageLimit ? ` / ${c.usageLimit}` : ""}</td>
                            <td className="text-right">{formatBRL(c.revenue)}</td>
                            <td className="text-right">{formatBRL(c.discountGiven)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card id="canais" className="scroll-mt-6">
              <CardHeader><CardTitle>Canais de venda</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-3 text-sm">
                {m.channels.map((c) => (
                  <span key={c.channel} className="rounded-full border px-3 py-1">{channelLabel[c.channel] ?? c.channel}: <b>{c.count}</b></span>
                ))}
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
