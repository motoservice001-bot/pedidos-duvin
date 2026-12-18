import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { LayoutDashboard } from "lucide-react";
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
          <RangeFilter
            from={from}
            to={to}
            onChange={(f, t) => navigate({ search: { from: f, to: t }, replace: true })}
          />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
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
