import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { LayoutDashboard, Printer } from "lucide-react";
import { z } from "zod";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Kpi, RangeFilter, formatBRL, toIsoEnd, toIsoStart } from "@/components/range-filter";
import { getSalesReport } from "@/lib/wix.functions";

const search = z.object({ from: z.string().optional(), to: z.string().optional() });

export const Route = createFileRoute("/admin/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard | Pontello Duvin" },
      {
        name: "description",
        content: "Gráfico de vendas da loja Pontello Duvin a partir dos pedidos do Wix.",
      },
      { property: "og:title", content: "Dashboard | Pontello Duvin" },
      {
        property: "og:description",
        content: "Gráfico de vendas da loja Pontello Duvin a partir dos pedidos do Wix.",
      },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: DashboardPage,
});

function formatDay(day: string) {
  const d = new Date(`${day}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? day
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function DashboardPage() {
  const { from, to } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const fn = useServerFn(getSalesReport);
  const q = useQuery({
    queryKey: ["wix", "sales", from ?? "", to ?? ""],
    queryFn: () => fn({ data: { from: toIsoStart(from), to: toIsoEnd(to) } }),
  });
  const r = q.data?.report;
  const chartData = (r?.byDay ?? []).map((d) => ({
    dia: formatDay(d.date),
    faturamento: d.revenue,
    pedidos: d.orders,
    clientes: d.customers ?? [],
  }));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
              <LayoutDashboard className="h-5 w-5 text-gold" />
            </span>
            <div>
              <h1 className="font-serif text-2xl tracking-tight">Dashboard</h1>
              <p className="text-sm text-muted-foreground">
                Gráfico de vendas dos pedidos da loja no Wix.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
            <RangeFilter
              from={from}
              to={to}
              onChange={(f, t) => navigate({ search: { from: f, to: t }, replace: true })}
            />
            <button
              type="button"
              onClick={async () => {
                const el = document.getElementById("relatorio-vendas");
                if (!el) return;
                const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
                  import("html2canvas-pro"),
                  import("jspdf"),
                ]);
                const canvas = await html2canvas(el, { scale: 2, backgroundColor: "#ffffff" });
                const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
                const pageW = pdf.internal.pageSize.getWidth();
                const pageH = pdf.internal.pageSize.getHeight();
                const imgW = pageW - 20;
                const imgH = (canvas.height * imgW) / canvas.width;
                const img = canvas.toDataURL("image/png");
                let y = 10;
                let remaining = imgH;
                pdf.addImage(img, "PNG", 10, y, imgW, imgH);
                remaining -= pageH - 20;
                while (remaining > 0) {
                  y -= pageH - 20;
                  pdf.addPage();
                  pdf.addImage(img, "PNG", 10, y, imgW, imgH);
                  remaining -= pageH - 20;
                }
                const hoje = new Date().toLocaleDateString("pt-BR").replaceAll("/", "-");
                pdf.save(`Vendas ${hoje}.pdf`);
              }}
              className="inline-flex items-center gap-2 rounded-md border border-gold/50 bg-gold/10 px-4 py-2 text-sm font-medium hover:bg-gold/20"
            >
              <Printer className="h-4 w-4 text-gold" />
              Gerar PDF do relatório de vendas
            </button>
          </div>
        </div>
      </header>

      <main id="relatorio-vendas" className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {q.isLoading && <p className="text-sm text-muted-foreground">Carregando vendas…</p>}
        {q.data?.error && (
          <p className="text-sm text-destructive">
            {q.data.error.message} — {q.data.error.detail}
          </p>
        )}
        {r && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Kpi
                label="Faturamento"
                value={formatBRL(r.revenue)}
                hint={`Pago: ${formatBRL(r.paidRevenue)}`}
              />
              <Kpi
                label="Pedidos"
                value={String(r.ordersCount)}
                hint={`${r.paidCount} pagos · ${r.canceledCount} cancelados`}
              />
              <Kpi label="Ticket médio" value={formatBRL(r.avgTicket)} />
              <Kpi label="Itens vendidos" value={String(r.itemsSold)} />
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Vendas por dia</CardTitle>
              </CardHeader>
              <CardContent>
                {chartData.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sem vendas no período.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={360}>
                    <BarChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="dia" tickLine={false} axisLine={false} />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v: number) => formatBRL(v)}
                        width={90}
                      />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
                      <Bar dataKey="faturamento" fill="var(--gold)" shape={<Bar3D />} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Relatório de vendas</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Pontello Duvin · {from || "início"} a {to || "hoje"} · Faturamento{" "}
                  {formatBRL(r.revenue)} · {r.ordersCount} pedidos · Ticket médio{" "}
                  {formatBRL(r.avgTicket)}
                </p>
              </CardHeader>
              <CardContent>
                {chartData.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sem vendas no período.</p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-4 font-medium">Dia</th>
                        <th className="py-2 pr-4 font-medium">Clientes</th>
                        <th className="py-2 pr-4 text-right font-medium">Pedidos</th>
                        <th className="py-2 text-right font-medium">Faturamento</th>
                      </tr>
                    </thead>
                    <tbody>
                      {chartData.map((d) => (
                        <tr key={d.dia} className="border-b align-top last:border-0">
                          <td className="py-2 pr-4 whitespace-nowrap">{d.dia}</td>
                          <td className="py-2 pr-4">
                            {d.clientes.map((c, i) => (
                              <div key={i} className="flex justify-between gap-4">
                                <span>{c.name}</span>
                                <span className="text-muted-foreground">{formatBRL(c.total)}</span>
                              </div>
                            ))}
                          </td>
                          <td className="py-2 pr-4 text-right">{d.pedidos}</td>
                          <td className="py-2 text-right font-medium">{formatBRL(d.faturamento)}</td>
                        </tr>
                      ))}
                      <tr className="font-medium">
                        <td className="py-2 pr-4" colSpan={2}>Total do período</td>
                        <td className="py-2 pr-4 text-right">{r.ordersCount}</td>
                        <td className="py-2 text-right">{formatBRL(r.revenue)}</td>
                      </tr>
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

type TooltipEntry = {
  payload?: {
    dia: string;
    faturamento: number;
    pedidos: number;
    clientes: { name: string; total: number }[];
  };
};

function ChartTooltip({ active, payload }: { active?: boolean; payload?: TooltipEntry[] }) {
  const d = payload?.[0]?.payload;
  if (!active || !d) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="font-medium">
        {d.dia} · {formatBRL(d.faturamento)} · {d.pedidos} pedido{d.pedidos === 1 ? "" : "s"}
      </p>
      {d.clientes.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-muted-foreground">
          {d.clientes.map((c, i) => (
            <li key={i} className="flex justify-between gap-4">
              <span>{c.name}</span>
              <span>{formatBRL(c.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Barra com efeito 3D: face frontal, topo e lateral em tons do dourado.
function Bar3D(props: { x?: number; y?: number; width?: number; height?: number }) {
  const { x = 0, y = 0, width = 0, height = 0 } = props;
  if (height <= 0 || width <= 0) return null;
  const depth = Math.min(14, width * 0.35);
  const dx = depth * 0.7;
  const dy = depth * 0.55;
  return (
    <g>
      <polygon
        points={`${x},${y} ${x + dx},${y - dy} ${x + width + dx},${y - dy} ${x + width},${y}`}
        fill="var(--gold)"
        opacity={0.55}
      />
      <polygon
        points={`${x + width},${y} ${x + width + dx},${y - dy} ${x + width + dx},${y + height - dy} ${x + width},${y + height}`}
        fill="var(--gold)"
        opacity={0.35}
      />
      <rect x={x} y={y} width={width} height={height} fill="var(--gold)" />
    </g>
  );
}
