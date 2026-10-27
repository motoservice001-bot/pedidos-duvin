import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, ExternalLink } from "lucide-react";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Kpi, RangeFilter, formatBRL, toIsoEnd, toIsoStart } from "@/components/range-filter";
import { getAnalyticsData, getTrafficData, PRODUCTION_SITE_ID } from "@/lib/wix.functions";

const search = z.object({ from: z.string().optional(), to: z.string().optional() });

export const Route = createFileRoute("/admin/analise")({
  head: () => ({
    meta: [
      { title: "Análises | Pontello Duvin" },
      { name: "description", content: "Análises de vendas e comportamento da loja Pontello Duvin a partir do Wix." },
      { property: "og:title", content: "Análises | Pontello Duvin" },
      { property: "og:description", content: "Análises de vendas e comportamento da loja Pontello Duvin a partir do Wix." },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: AnalisePage,
});

const statusLabel: Record<string, string> = {
  PAID: "Pago", NOT_PAID: "Não pago", PENDING: "Pendente", PARTIALLY_PAID: "Parcial",
  FULLY_REFUNDED: "Reembolsado", PARTIALLY_REFUNDED: "Reemb. parcial", CANCELED: "Cancelado",
};

function pct(cur: number, prev: number | null | undefined): string | undefined {
  if (prev == null || prev === 0 || cur === 0) return undefined;
  const d = Math.round(((cur - prev) / prev) * 100);
  if (!Number.isFinite(d) || d === 0) return undefined;
  return `${d > 0 ? "+" : "−"}${Math.abs(d)}% vs. período anterior`;
}

function variation(cur: number, prev: number | null | undefined): string {
  if (prev == null || prev === 0) return "—";
  const d = Math.round(((cur - prev) / prev) * 100);
  if (!Number.isFinite(d)) return "—";
  return `${d > 0 ? "+" : "−"}${Math.abs(d)}%`;
}

const WIX_ANALYTICS_URL = `https://manage.wix.com/dashboard/${PRODUCTION_SITE_ID}/analytics`;

function WixOnlyNotice({ id, title }: { id: string; title: string }) {
  return (
    <Card id={id} className="scroll-mt-6">
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        <p>
          O Wix não libera esses dados pela API — visitantes no site e gravações de sessão ficam
          disponíveis apenas no painel do Wix.
        </p>
        <a
          href={WIX_ANALYTICS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-sm text-gold underline-offset-4 hover:underline"
        >
          Abrir Análises no Wix <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </CardContent>
    </Card>
  );
}

function AnalisePage() {
  const { from, to } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const fn = useServerFn(getAnalyticsData);
  const q = useQuery({
    queryKey: ["wix", "analise", from ?? "", to ?? ""],
    queryFn: () => fn({ data: { from: toIsoStart(from), to: toIsoEnd(to) } }),
    refetchInterval: 30_000,
  });
  const tfn = useServerFn(getTrafficData);
  const tq = useQuery({
    queryKey: ["wix", "trafego", from ?? "", to ?? ""],
    queryFn: () => tfn({ data: { from: toIsoStart(from), to: toIsoEnd(to) } }),
  });
  const t = tq.data?.data;
  const fmtD = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  const maxSess = Math.max(1, ...(t?.current.sessionsByDay.map((x) => x.value) ?? [1]));
  const d = q.data?.data;
  const cur = d?.current;
  const prev = d?.previous ?? null;
  const validCur = cur ? cur.ordersCount - cur.canceledCount : 0;
  const validPrev = prev ? prev.ordersCount - prev.canceledCount : 0;
  const maxDay = Math.max(1, ...(cur?.byDay.map((x) => x.revenue) ?? [1]));


  const insightRows: { label: string; cur: number; prev: number | null; fmt: (n: number) => string }[] = cur
    ? [
        { label: "Faturamento", cur: cur.revenue, prev: prev?.revenue ?? null, fmt: formatBRL },
        { label: "Pedidos", cur: validCur, prev: validPrev, fmt: (n) => String(n) },
        { label: "Ticket médio", cur: cur.avgTicket, prev: prev?.avgTicket ?? null, fmt: formatBRL },
        { label: "Itens vendidos", cur: cur.itemsSold, prev: prev?.itemsSold ?? null, fmt: (n) => String(n) },
        { label: "Descontos", cur: cur.discounts, prev: prev?.discounts ?? null, fmt: formatBRL },
        { label: "Frete", cur: cur.shipping, prev: prev?.shipping ?? null, fmt: formatBRL },
        { label: "Clientes que compraram", cur: cur.newCustomers + cur.returningCustomers, prev: prev ? prev.newCustomers + prev.returningCustomers : null, fmt: (n) => String(n) },
      ]
    : [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
              <BarChart3 className="h-5 w-5 text-gold" />
            </span>
            <div>
              <h1 className="font-serif text-2xl tracking-tight">Análises</h1>
              <p className="text-sm text-muted-foreground">Visão geral e comparação de períodos da loja no Wix.</p>
            </div>
          </div>
          <RangeFilter from={from} to={to} onChange={(f, t) => navigate({ search: { from: f, to: t }, replace: true })} />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {q.isLoading && <p className="text-sm text-muted-foreground">Carregando análises…</p>}
        {q.data?.error && <p className="text-sm text-destructive">{q.data.error.message} — {q.data.error.detail}</p>}
        {cur && (
          <>
            <Card id="destaques" className="scroll-mt-6">
              <CardHeader>
                <CardTitle>Principais estatísticas</CardTitle>
                {t && (
                  <p className="text-xs text-muted-foreground">
                    {fmtD(t.range.start)} – {fmtD(t.range.end)} · em comparação com o período anterior ({fmtD(t.range.prevStart)} – {fmtD(t.range.prevEnd)})
                  </p>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {tq.isLoading && <p className="text-sm text-muted-foreground">Carregando estatísticas do site…</p>}
                {tq.data?.error && <p className="text-sm text-destructive">{tq.data.error.message} — {tq.data.error.detail}</p>}
                {t && (
                  <>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                      <Kpi label="Sessões do site" value={String(t.current.totals.TOTAL_SESSIONS)} hint={pct(t.current.totals.TOTAL_SESSIONS, t.previous?.TOTAL_SESSIONS)} />
                      <Kpi label="Vendas totais" value={formatBRL(t.current.totals.TOTAL_SALES)} hint={pct(t.current.totals.TOTAL_SALES, t.previous?.TOTAL_SALES)} />
                      <Kpi label="Pedidos totais" value={String(t.current.totals.TOTAL_ORDERS)} hint={pct(t.current.totals.TOTAL_ORDERS, t.previous?.TOTAL_ORDERS)} />
                      <Kpi label="Visitantes únicos" value={String(t.current.totals.TOTAL_UNIQUE_VISITORS)} hint={pct(t.current.totals.TOTAL_UNIQUE_VISITORS, t.previous?.TOTAL_UNIQUE_VISITORS)} />
                      <Kpi label="Cliques para contato" value={String(t.current.totals.CLICKS_TO_CONTACT)} hint={pct(t.current.totals.CLICKS_TO_CONTACT, t.previous?.CLICKS_TO_CONTACT)} />
                      <Kpi label="Formulários enviados" value={String(t.current.totals.TOTAL_FORMS_SUBMITTED)} hint={pct(t.current.totals.TOTAL_FORMS_SUBMITTED, t.previous?.TOTAL_FORMS_SUBMITTED)} />
                      <Kpi label="Taxa de conversão" value={t.current.totals.TOTAL_SESSIONS ? `${((t.current.totals.TOTAL_ORDERS / t.current.totals.TOTAL_SESSIONS) * 100).toFixed(1).replace(".", ",")}%` : "0%"} hint="pedidos ÷ sessões" />
                      <Kpi label="Ticket médio" value={formatBRL(t.current.totals.TOTAL_ORDERS ? t.current.totals.TOTAL_SALES / t.current.totals.TOTAL_ORDERS : 0)} hint="vendas ÷ pedidos" />
                    </div>
                    <div>
                      <h3 className="mb-2 text-sm font-medium">Sessões por dia</h3>
                      <div className="flex h-32 items-end gap-1">
                        {t.current.sessionsByDay.map((x) => (
                          <div key={x.date} title={`${new Date(`${x.date}T00:00:00`).toLocaleDateString("pt-BR")}: ${x.value} sessões`} className="min-w-[4px] flex-1 rounded-t bg-gold" style={{ height: `${Math.max(2, (x.value / maxSess) * 100)}%` }} />
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card id="tempo-real" className="scroll-mt-6">
              <CardHeader>
                <CardTitle>Análises em tempo real — pedidos de hoje</CardTitle>
                <p className="text-xs text-muted-foreground">Atualiza sozinho a cada 30 segundos.</p>
              </CardHeader>
              <CardContent>
                {d?.todayOrders.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum pedido hoje até agora.</p>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="text-left text-muted-foreground">
                      <tr><th>Horário</th><th>Pedido</th><th>Cliente</th><th>Pagamento</th><th className="text-right">Total</th></tr>
                    </thead>
                    <tbody>
                      {d?.todayOrders.map((o) => (
                        <tr key={o.id} className="border-t">
                          <td className="py-1.5">{new Date(o.time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</td>
                          <td><Link to="/admin/pedido/$orderId" params={{ orderId: o.id }} search={{ site: PRODUCTION_SITE_ID }} className="hover:underline">{o.number}</Link></td>
                          <td>{o.customer}</td>
                          <td>
                            {o.paymentMethod !== "—" && <span>{o.paymentMethod} · </span>}
                            <Badge variant={o.paymentStatus === "PAID" ? "default" : "outline"}>{statusLabel[o.paymentStatus] ?? o.paymentStatus}</Badge>
                          </td>
                          <td className="text-right">{formatBRL(o.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              <Card id="trafego" className="scroll-mt-6">
                <CardHeader><CardTitle>Visão geral do tráfego</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {t ? (
                    <>
                      <div className="flex justify-between border-b pb-1.5"><span>Sessões</span><b>{t.current.totals.TOTAL_SESSIONS}</b></div>
                      <div className="flex justify-between border-b pb-1.5"><span>Visitantes únicos</span><b>{t.current.totals.TOTAL_UNIQUE_VISITORS}</b></div>
                      <div className="flex justify-between"><span>Sessões por visitante</span><b>{t.current.totals.TOTAL_UNIQUE_VISITORS ? (t.current.totals.TOTAL_SESSIONS / t.current.totals.TOTAL_UNIQUE_VISITORS).toFixed(2).replace(".", ",") : "0"}</b></div>
                      <a href={WIX_ANALYTICS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 pt-2 text-gold hover:underline">Origem do tráfego no Wix <ExternalLink className="h-3.5 w-3.5" /></a>
                    </>
                  ) : <p className="text-muted-foreground">Carregando…</p>}
                </CardContent>
              </Card>
              <WixOnlyNotice id="gravacoes" title="Gravações de sessões" />
            </div>

            <Card id="comportamento" className="scroll-mt-6">
              <CardHeader><CardTitle>Comportamento de compra</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Kpi label="Itens por pedido" value={(Math.round(cur.avgItemsPerOrder * 10) / 10).toLocaleString("pt-BR")} />
                  <Kpi
                    label="Pedidos com desconto"
                    value={validCur ? `${Math.round((cur.ordersWithDiscount / validCur) * 100)}%` : "0%"}
                    hint={`${cur.ordersWithDiscount} de ${validCur}`}
                  />
                  <Kpi label="Clientes que voltaram" value={String(cur.returningCustomers)} hint={`${cur.newCustomers} novos`} />
                  <Kpi label="Desconto médio" value={validCur ? formatBRL(cur.totalDiscount / validCur) : formatBRL(0)} />
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <h3 className="mb-2 text-sm font-medium">Formas de pagamento</h3>
                    <table className="w-full text-sm">
                      <thead className="text-left text-muted-foreground"><tr><th>Forma</th><th className="text-right">Pedidos</th><th className="text-right">Total</th></tr></thead>
                      <tbody>
                        {cur.paymentMethods.map((p) => (
                          <tr key={p.method} className="border-t"><td className="py-1.5">{p.method}</td><td className="text-right">{p.count}</td><td className="text-right">{formatBRL(p.revenue)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div>
                    <h3 className="mb-2 text-sm font-medium">Canais de venda</h3>
                    <table className="w-full text-sm">
                      <thead className="text-left text-muted-foreground"><tr><th>Canal</th><th className="text-right">Pedidos</th><th className="text-right">Total</th></tr></thead>
                      <tbody>
                        {cur.channels.map((c) => (
                          <tr key={c.channel} className="border-t"><td className="py-1.5">{c.channel}</td><td className="text-right">{c.count}</td><td className="text-right">{formatBRL(c.revenue)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card id="marketing" className="scroll-mt-6">
              <CardHeader><CardTitle>Marketing</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Kpi label="Pedidos com desconto" value={`${cur.ordersWithDiscount} / ${validCur}`} />
                  <Kpi label="Total em descontos" value={formatBRL(cur.totalDiscount)} />
                  <Kpi label="Clientes que voltaram" value={String(cur.returningCustomers)} hint={`${cur.newCustomers} compraram uma vez`} />
                  <Kpi label="Canais de venda" value={String(cur.channels.length)} hint={cur.channels.map((c) => c.channel).join(", ")} />
                </div>
                <Link to="/admin/marketing" className="inline-flex items-center gap-1.5 text-sm text-gold underline-offset-4 hover:underline">
                  Ver cupons e detalhes de marketing <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </CardContent>
            </Card>

            <Card id="insights" className="scroll-mt-6">
              <CardHeader><CardTitle>Insights e análises comparativas</CardTitle></CardHeader>
              <CardContent className="space-y-6">
                <div className="flex h-40 items-end gap-1 overflow-x-auto">
                  {cur.byDay.map((day) => (
                    <div
                      key={day.date}
                      title={`${new Date(`${day.date}T00:00:00`).toLocaleDateString("pt-BR")}: ${formatBRL(day.revenue)} (${day.orders} pedidos)`}
                      className="min-w-[6px] flex-1 rounded-t bg-gold"
                      style={{ height: `${Math.max(2, (day.revenue / maxDay) * 100)}%` }}
                    />
                  ))}
                </div>
                <table className="w-full text-sm">
                  <thead className="text-left text-muted-foreground">
                    <tr><th>Indicador</th><th className="text-right">Período atual</th><th className="text-right">Período anterior</th><th className="text-right">Variação</th></tr>
                  </thead>
                  <tbody>
                    {insightRows.map((r) => (
                      <tr key={r.label} className="border-t">
                        <td className="py-1.5">{r.label}</td>
                        <td className="text-right">{r.fmt(r.cur)}</td>
                        <td className="text-right text-muted-foreground">{r.prev != null ? r.fmt(r.prev) : "—"}</td>
                        <td className="text-right">{variation(r.cur, r.prev)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card id="relatorios" className="scroll-mt-6">
              <CardHeader><CardTitle>Todos os relatórios</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-3 text-sm">
                <Link to="/admin/resumo" className="rounded-full border px-4 py-2 hover:bg-muted/50">Resumo de pedidos</Link>
                <Link to="/admin/canais" className="rounded-full border px-4 py-2 hover:bg-muted/50">Canais de venda</Link>
                <Link to="/admin/vendas" className="rounded-full border px-4 py-2 hover:bg-muted/50">Relatório de vendas</Link>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
