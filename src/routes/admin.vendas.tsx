import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Barcode, TrendingUp } from "lucide-react";
import { z } from "zod";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Kpi, RangeFilter, formatBRL, toIsoEnd, toIsoStart } from "@/components/range-filter";
import { getSalesReport } from "@/lib/wix.functions";

const search = z.object({ from: z.string().optional(), to: z.string().optional() });

export const Route = createFileRoute("/admin/vendas")({
  head: () => ({
    meta: [
      { title: "Vendas | Pontello Duvin" },
      { name: "description", content: "Indicadores de vendas da loja Pontello Duvin a partir do Wix." },
      { property: "og:title", content: "Vendas | Pontello Duvin" },
      { property: "og:description", content: "Indicadores de vendas da loja Pontello Duvin a partir do Wix." },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: VendasPage,
});

const statusLabel: Record<string, string> = {
  PAID: "Pago", NOT_PAID: "Não pago", PENDING: "Pendente", PARTIALLY_PAID: "Parcial",
  FULLY_REFUNDED: "Reembolsado", PARTIALLY_REFUNDED: "Reemb. parcial", CANCELED: "Cancelado",
};

function VendasPage() {
  const { from, to } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const fn = useServerFn(getSalesReport);
  const q = useQuery({
    queryKey: ["wix", "sales", from ?? "", to ?? ""],
    queryFn: () => fn({ data: { from: toIsoStart(from), to: toIsoEnd(to) } }),
  });
  const r = q.data?.report;
  const maxDay = Math.max(1, ...(r?.byDay.map((d) => d.revenue) ?? [1]));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
              <TrendingUp className="h-5 w-5 text-gold" />
            </span>
            <div>
              <h1 className="font-serif text-2xl tracking-tight">Vendas</h1>
              <p className="text-sm text-muted-foreground">Dados dos pedidos da loja no Wix.</p>
            </div>
          </div>
          <RangeFilter from={from} to={to} onChange={(f, t) => navigate({ search: { from: f, to: t }, replace: true })} />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {q.isLoading && <p className="text-sm text-muted-foreground">Carregando vendas…</p>}
        {q.data?.error && (
          <p className="text-sm text-destructive">{q.data.error.message} — {q.data.error.detail}</p>
        )}
        {r && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Kpi label="Faturamento" value={formatBRL(r.revenue)} hint={`Pago: ${formatBRL(r.paidRevenue)}`} />
              <Kpi label="Pedidos" value={String(r.ordersCount)} hint={`${r.paidCount} pagos · ${r.canceledCount} cancelados`} />
              <Kpi label="Ticket médio" value={formatBRL(r.avgTicket)} />
              <Kpi label="Itens vendidos" value={String(r.itemsSold)} />
              <Kpi label="Descontos" value={formatBRL(r.discounts)} />
              <Kpi label="Frete" value={formatBRL(r.shipping)} />
            </div>

            <Card id="faturamento" className="scroll-mt-6">
              <CardHeader><CardTitle>Faturamento por dia</CardTitle></CardHeader>
              <CardContent>
                {r.byDay.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sem vendas no período.</p>
                ) : (
                  <div className="flex h-48 items-end gap-1 overflow-x-auto">
                    {r.byDay.map((d) => (
                      <div
                        key={d.date}
                        title={`${new Date(`${d.date}T00:00:00`).toLocaleDateString("pt-BR")}: ${formatBRL(d.revenue)} (${d.orders} pedidos)`}
                        className="min-w-[6px] flex-1 rounded-t bg-gold"
                        style={{ height: `${Math.max(2, (d.revenue / maxDay) * 100)}%` }}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              <Card id="produtos" className="scroll-mt-6">
                <CardHeader><CardTitle>Produtos mais vendidos</CardTitle></CardHeader>
                <CardContent>
                  <table className="w-full text-sm">
                    <thead className="text-left text-muted-foreground"><tr><th>Produto</th><th className="text-right">Qtd</th><th className="text-right">Total</th></tr></thead>
                    <tbody>
                      {r.topProducts.map((p) => (
                        <tr key={p.name} className="border-t"><td className="py-1.5">{p.name}</td><td className="text-right">{p.quantity}</td><td className="text-right">{formatBRL(p.revenue)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
              <Card id="clientes" className="scroll-mt-6">
                <CardHeader><CardTitle>Melhores clientes</CardTitle></CardHeader>
                <CardContent>
                  <table className="w-full text-sm">
                    <thead className="text-left text-muted-foreground"><tr><th>Cliente</th><th className="text-right">Pedidos</th><th className="text-right">Total</th></tr></thead>
                    <tbody>
                      {r.topCustomers.map((c) => (
                        <tr key={c.email} className="border-t"><td className="py-1.5">{c.name}<div className="text-xs text-muted-foreground">{c.email}</div></td><td className="text-right">{c.orders}</td><td className="text-right">{formatBRL(c.revenue)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>

            <Card id="pagamentos" className="scroll-mt-6">
              <CardHeader><CardTitle>Situação do pagamento</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-3 text-sm">
                  {r.byPaymentStatus.map((s) => (
                    <span key={s.status} className="rounded-full border px-3 py-1">{statusLabel[s.status] ?? s.status}: <b>{s.count}</b></span>
                  ))}
                </div>
                {(r.payments ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sem vendas no período.</p>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="text-left text-muted-foreground">
                      <tr><th className="py-1.5 pr-4">Data da venda</th><th className="pr-4">Cliente</th><th className="pr-4">Forma de pagamento</th><th className="pr-4">Situação</th><th className="text-right">Valor</th></tr>
                    </thead>
                    <tbody>
                      {(r.payments ?? []).map((p, i) => {
                        const pendente = ["NOT_PAID", "PENDING", "PARTIALLY_PAID"].includes(p.status);
                        return (
                          <tr key={i} className={`border-t ${pendente ? "bg-destructive/10" : ""}`}>
                            <td className="py-1.5 pr-4 whitespace-nowrap">{p.date ? new Date(p.date).toLocaleDateString("pt-BR") : "—"}</td>
                            <td className="pr-4">{p.name}</td>
                            <td className="pr-4"><span className="inline-flex items-center gap-2">{p.brand && <BrandIcon brand={p.brand} />}{/pix/i.test(p.method) && (<img src="https://cdn.simpleicons.org/pix" alt="PIX" title="PIX" className="h-5 w-auto rounded border bg-white px-1 py-0.5" loading="lazy" />)}{/boleto/i.test(p.method) && (<span className="inline-flex h-5 items-center rounded border bg-white px-1" title="Boleto bancário"><Barcode className="h-4 w-6 text-neutral-800" /></span>)}{p.method || "—"}{p.bank ? ` (${p.bank})` : ""}
                            {/pix/i.test(p.method) && (
                              <span className="block text-xs text-muted-foreground">
                                {p.installments && p.installments > 1 ? `a prazo · ${p.installments}x` : "à vista"}
                                {p.feePct ? ` · taxa ${p.feePct.toLocaleString("pt-BR")}%` : ""}
                                {p.feeValue ? ` (${formatBRL(p.feeValue)})` : ""}
                              </span>
                            )}</span></td>
                            <td className="pr-4">
                              {pendente ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2 py-0.5 text-xs font-semibold text-destructive-foreground">⚠ Pendente · {statusLabel[p.status] ?? p.status}</span>
                              ) : (
                                statusLabel[p.status] ?? p.status
                              )}
                            </td>
                            <td className="text-right">{formatBRL(p.total)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}

const brandIcons: Record<string, { slug: string; label: string }> = {
  visa: { slug: "visa", label: "Visa" },
  mastercard: { slug: "mastercard", label: "Mastercard" },
  master: { slug: "mastercard", label: "Mastercard" },
  amex: { slug: "americanexpress", label: "Amex" },
  americanexpress: { slug: "americanexpress", label: "Amex" },
  diners: { slug: "dinersclub", label: "Diners" },
  dinersclub: { slug: "dinersclub", label: "Diners" },
  discover: { slug: "discover", label: "Discover" },
  jcb: { slug: "jcb", label: "JCB" },
};

function BrandIcon({ brand }: { brand: string }) {
  const key = brand.toLowerCase().replace(/[^a-z]/g, "");
  const icon = brandIcons[key];
  if (!icon) {
    return (
      <span className="inline-flex h-5 items-center rounded border bg-white px-1 text-[10px] font-semibold text-neutral-700">
        {brand}
      </span>
    );
  }
  return (
    <img
      src={`https://cdn.simpleicons.org/${icon.slug}`}
      alt={icon.label}
      title={icon.label}
      className="h-5 w-auto rounded border bg-white px-1 py-0.5"
      loading="lazy"
    />
  );
}
