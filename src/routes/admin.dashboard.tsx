import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { LayoutDashboard, Printer, TrendingDown, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { z } from "zod";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { RangeFilter, formatBRL, toIsoEnd, toIsoStart } from "@/components/range-filter";
import { getSalesReport } from "@/lib/wix.functions";

const search = z.object({ from: z.string().optional(), to: z.string().optional() });

export const Route = createFileRoute("/admin/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard | Pontello Duvin" },
      {
        name: "description",
        content: "Gráfico de vendas da Loja Pontello Duvin.",
      },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: DashboardPage,
});

type Granularidade = "dia" | "semana" | "mes";
type StatusFiltro = "todos" | "pagos" | "pendentes" | "cancelados";

const DOURADO = "#C89D3C";
const DOURADO_ESCURO = "#A67F2A";

function chavePeriodo(dataIso: string, g: Granularidade) {
  const d = new Date(dataIso);
  if (Number.isNaN(d.getTime())) return dataIso.slice(0, 10);
  if (g === "mes") return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  if (g === "semana") {
    const segunda = new Date(d);
    const diaSemana = (d.getDay() + 6) % 7;
    segunda.setDate(d.getDate() - diaSemana);
    return segunda.toISOString().slice(0, 10);
  }
  return dataIso.slice(0, 10);
}

function rotuloPeriodo(chave: string, g: Granularidade) {
  if (g === "mes") {
    const d = new Date(`${chave}-01T00:00:00`);
    return d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(".", "");
  }
  const d = new Date(`${chave}T00:00:00`);
  const base = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return g === "semana" ? `sem ${base}` : base;
}

function delta(atual: number, anterior?: number) {
  if (anterior === undefined || anterior === 0) return undefined;
  return ((atual - anterior) / anterior) * 100;
}

function KpiCard({
  label,
  value,
  hint,
  variacao,
}: {
  label: string;
  value: string;
  hint?: string;
  variacao?: number;
}) {
  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 font-serif text-2xl tabular-nums text-slate-900">{value}</div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        {hint && <span>{hint}</span>}
        {variacao !== undefined && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tabular-nums ${
              variacao >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
            }`}
          >
            {variacao >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {variacao >= 0 ? "+" : ""}
            {variacao.toFixed(1).replace(".", ",")}% vs. período anterior
          </span>
        )}
      </div>
    </div>
  );
}

function DashboardPage() {
  const { from, to } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const fn = useServerFn(getSalesReport);
  const [granularidade, setGranularidade] = useState<Granularidade>("dia");
  const [status, setStatus] = useState<StatusFiltro>("todos");

  const q = useQuery({
    queryKey: ["wix", "sales", from ?? "", to ?? ""],
    queryFn: () => fn({ data: { from: toIsoStart(from), to: toIsoEnd(to) } }),
  });

  // Período anterior de mesmo tamanho, para o delta dos KPIs.
  const anterior = useMemo(() => {
    if (!from || !to) return undefined;
    const inicio = new Date(`${from}T00:00:00`).getTime();
    const fim = new Date(`${to}T00:00:00`).getTime();
    const duracao = fim - inicio + 86400000;
    const fmt = (t: number) => new Date(t).toISOString().slice(0, 10);
    return { from: fmt(inicio - duracao), to: fmt(inicio - 86400000) };
  }, [from, to]);

  const qAnterior = useQuery({
    queryKey: ["wix", "sales-anterior", anterior?.from ?? "", anterior?.to ?? ""],
    queryFn: () =>
      fn({ data: { from: toIsoStart(anterior?.from), to: toIsoEnd(anterior?.to) } }),
    enabled: Boolean(anterior),
  });

  const r = q.data?.report;
  const ra = qAnterior.data?.report;

  const chartData = useMemo(() => {
    if (!r) return [];
    const filtrados = r.payments.filter((p) => {
      if (status === "pagos") return p.status === "PAID";
      if (status === "pendentes") return ["NOT_PAID", "PENDING", "PARTIALLY_PAID"].includes(p.status);
      if (status === "cancelados") return p.status === "CANCELED";
      return p.status !== "CANCELED";
    });
    const grupos = new Map<string, { faturamento: number; pedidos: number; clientes: { name: string; total: number }[] }>();
    for (const p of filtrados) {
      const chave = chavePeriodo(p.date, granularidade);
      const g = grupos.get(chave) ?? { faturamento: 0, pedidos: 0, clientes: [] };
      g.faturamento += p.total;
      g.pedidos++;
      g.clientes.push({ name: p.name, total: p.total });
      grupos.set(chave, g);
    }
    return [...grupos.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([chave, g]) => ({
        chave,
        rotulo: rotuloPeriodo(chave, granularidade),
        ...g,
      }));
  }, [r, granularidade, status]);

  const media = chartData.length
    ? chartData.reduce((a, d) => a + d.faturamento, 0) / chartData.length
    : 0;
  const topDias = [...chartData].sort((a, b) => b.faturamento - a.faturamento).slice(0, 5);
  const recentes = (r?.payments ?? []).slice(0, 6);
  const taxaPagos = r && r.ordersCount ? (r.paidCount / r.ordersCount) * 100 : 0;

  const ytd = () => {
    const hoje = new Date();
    navigate({
      search: { from: `${hoje.getFullYear()}-01-01`, to: hoje.toISOString().slice(0, 10) },
      replace: true,
    });
  };

  const botaoToggle = (ativo: boolean) =>
    `rounded-full px-3 py-1.5 text-sm transition ${
      ativo ? "bg-slate-900 font-semibold text-white" : "text-slate-600 hover:bg-slate-100"
    }`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="border-b border-[#E5E7EB] bg-white/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C89D3C]/40 bg-[#C89D3C]/10">
              <LayoutDashboard className="h-5 w-5 text-[#A67F2A]" />
            </span>
            <div>
              <h1 className="font-serif text-2xl tracking-tight">Dashboard</h1>
              <p className="text-sm text-slate-500">Vendas da Loja Pontello Duvin.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-end gap-2">
              <RangeFilter
                from={from}
                to={to}
                onChange={(f, t) => navigate({ search: { from: f, to: t }, replace: true })}
              />
              <button
                type="button"
                onClick={ytd}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
              >
                Este ano (YTD)
              </button>
            </div>
            <button
              type="button"
              onClick={async () => {
                const el = document.getElementById("relatorio-vendas");
                if (!el) return;
                const { gerarPdfDoElemento } = await import("@/lib/gerar-pdf");
                const hoje = new Date().toLocaleDateString("pt-BR").replaceAll("/", "-");
                await gerarPdfDoElemento(el, `Vendas ${hoje}.pdf`);
              }}
              className="inline-flex items-center gap-2 rounded-full border border-[#C89D3C]/50 bg-[#C89D3C]/10 px-4 py-2 text-sm font-medium hover:bg-[#C89D3C]/20"
            >
              <Printer className="h-4 w-4 text-[#A67F2A]" />
              Gerar PDF do relatório de vendas
            </button>
          </div>
        </div>
      </header>

      <main id="relatorio-vendas" className="mx-auto max-w-6xl space-y-5 px-6 py-8">
        {q.isLoading && <p className="text-sm text-slate-500">Carregando vendas…</p>}
        {q.data?.error && (
          <p className="text-sm text-red-600">
            {q.data.error.message} — {q.data.error.detail}
          </p>
        )}
        {r && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KpiCard
                label="Receita paga"
                value={formatBRL(r.paidRevenue)}
                hint={`Faturamento: ${formatBRL(r.revenue)}`}
                variacao={delta(r.paidRevenue, ra?.paidRevenue)}
              />
              <KpiCard
                label="Ticket médio"
                value={formatBRL(r.avgTicket)}
                hint={`${r.itemsSold} itens vendidos`}
                variacao={delta(r.avgTicket, ra?.avgTicket)}
              />
              <KpiCard
                label="Pedidos pagos × cancelados"
                value={`${r.paidCount} × ${r.canceledCount}`}
                hint={`${r.ordersCount} pedidos no período`}
                variacao={delta(r.paidCount, ra?.paidCount)}
              />
              <KpiCard
                label="Taxa de pedidos pagos"
                value={`${taxaPagos.toFixed(1).replace(".", ",")}%`}
                hint="Pagos sobre o total de pedidos"
              />
            </div>

            <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-semibold">Vendas por {granularidade}</h2>
                  <p className="text-xs text-slate-500">
                    Linha tracejada: média de {formatBRL(media)} por {granularidade}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 print:hidden">
                  <div className="flex rounded-full border border-slate-200 p-0.5">
                    {(["dia", "semana", "mes"] as Granularidade[]).map((g) => (
                      <button key={g} type="button" onClick={() => setGranularidade(g)} className={botaoToggle(granularidade === g)}>
                        {g === "dia" ? "Dia" : g === "semana" ? "Semana" : "Mês"}
                      </button>
                    ))}
                  </div>
                  <div className="flex rounded-full border border-slate-200 p-0.5">
                    {(
                      [
                        ["todos", "Todos"],
                        ["pagos", "Pagos"],
                        ["pendentes", "Pendentes"],
                        ["cancelados", "Cancelados"],
                      ] as [StatusFiltro, string][]
                    ).map(([valor, rotulo]) => (
                      <button key={valor} type="button" onClick={() => setStatus(valor)} className={botaoToggle(status === valor)}>
                        {rotulo}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {chartData.length === 0 ? (
                <p className="text-sm text-slate-500">Sem vendas neste recorte.</p>
              ) : (
                <ResponsiveContainer width="100%" height={340}>
                  <BarChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: 4 }} barCategoryGap="28%">
                    <CartesianGrid stroke="#EEF1F5" vertical={false} />
                    <XAxis
                      dataKey="rotulo"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 12, fill: "#64748B" }}
                      interval="preserveStartEnd"
                      minTickGap={36}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 12, fill: "#64748B" }}
                      tickFormatter={(v: number) => formatBRL(v)}
                      width={92}
                    />
                    <Tooltip content={<ChartTooltip media={media} />} cursor={{ fill: "#F1F5F9" }} />
                    <ReferenceLine y={media} stroke="#94A3B8" strokeDasharray="6 5" />
                    <Bar dataKey="faturamento" radius={[7, 7, 0, 0]} maxBarSize={44}>
                      {chartData.map((d) => (
                        <Cell key={d.chave} fill={d.faturamento >= media ? DOURADO : "#E3CD93"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </section>

            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <h2 className="font-serif text-lg font-semibold">Top dias de venda</h2>
                <ul className="mt-3 divide-y divide-slate-100 text-sm">
                  {topDias.map((d, i) => (
                    <li key={d.chave} className="flex items-center justify-between gap-4 py-2.5">
                      <span className="tabular-nums text-slate-500">
                        {i + 1}. {d.rotulo} · {d.pedidos} pedido{d.pedidos === 1 ? "" : "s"}
                      </span>
                      <strong className="tabular-nums">{formatBRL(d.faturamento)}</strong>
                    </li>
                  ))}
                  {topDias.length === 0 && <li className="py-2.5 text-slate-500">Sem vendas no período.</li>}
                </ul>
              </section>

              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <h2 className="font-serif text-lg font-semibold">Pedidos recentes</h2>
                <ul className="mt-3 divide-y divide-slate-100 text-sm">
                  {recentes.map((p, i) => (
                    <li key={`${p.orderId}-${i}`} className="flex items-center justify-between gap-4 py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{p.name}</span>
                        <span className="block text-xs tabular-nums text-slate-500">
                          {new Date(p.date).toLocaleDateString("pt-BR")} · {p.method || "—"}
                        </span>
                      </span>
                      <strong className="tabular-nums">{formatBRL(p.total)}</strong>
                    </li>
                  ))}
                  {recentes.length === 0 && <li className="py-2.5 text-slate-500">Sem pedidos no período.</li>}
                </ul>
              </section>
            </div>

            <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <h2 className="font-serif text-lg font-semibold">Relatório de vendas</h2>
              <p className="mb-3 text-sm text-slate-500">
                Pontello Duvin · {from ? new Date(`${from}T00:00:00`).toLocaleDateString("pt-BR") : "início"} a{" "}
                {to ? new Date(`${to}T00:00:00`).toLocaleDateString("pt-BR") : "hoje"} · Faturamento{" "}
                {formatBRL(r.revenue)} · {r.ordersCount} pedidos · Ticket médio {formatBRL(r.avgTicket)}
              </p>
              {r.byDay.length === 0 ? (
                <p className="text-sm text-slate-500">Sem vendas no período.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-100 text-left text-slate-500">
                        <th className="py-2 pr-4 font-medium">Dia</th>
                        <th className="py-2 pr-4 font-medium">Clientes</th>
                        <th className="py-2 pr-4 text-right font-medium">Pedidos</th>
                        <th className="py-2 text-right font-medium">Faturamento</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.byDay.map((d) => (
                        <tr key={d.date} className="border-b border-slate-50 align-top last:border-0">
                          <td className="whitespace-nowrap py-2 pr-4">
                            {new Date(`${d.date}T00:00:00`).toLocaleDateString("pt-BR")}
                          </td>
                          <td className="py-2 pr-4">
                            {d.customers.map((c, i) => (
                              <div key={i} className="flex justify-between gap-4">
                                <span>{c.name}</span>
                                <span className="text-slate-500">{formatBRL(c.total)}</span>
                              </div>
                            ))}
                          </td>
                          <td className="py-2 pr-4 text-right">{d.orders}</td>
                          <td className="py-2 text-right font-medium">{formatBRL(d.revenue)}</td>
                        </tr>
                      ))}
                      <tr className="font-semibold">
                        <td className="py-2 pr-4" colSpan={2}>Total do período</td>
                        <td className="py-2 pr-4 text-right">{r.ordersCount}</td>
                        <td className="py-2 text-right">{formatBRL(r.revenue)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

type TooltipEntry = {
  payload?: {
    rotulo: string;
    faturamento: number;
    pedidos: number;
    clientes: { name: string; total: number }[];
  };
};

function ChartTooltip({
  active,
  payload,
  media,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  media: number;
}) {
  const d = payload?.[0]?.payload;
  if (!active || !d) return null;
  const variacao = media ? ((d.faturamento - media) / media) * 100 : 0;
  return (
    <div className="max-w-xs rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-lg">
      <p className="font-semibold tabular-nums">
        {d.rotulo} · {formatBRL(d.faturamento)}
      </p>
      <p className="text-xs tabular-nums text-slate-500">
        {d.pedidos} pedido{d.pedidos === 1 ? "" : "s"} ·{" "}
        <span className={variacao >= 0 ? "font-semibold text-emerald-700" : "font-semibold text-red-700"}>
          {variacao >= 0 ? "+" : ""}
          {variacao.toFixed(0)}% vs. média
        </span>
      </p>
      {d.clientes.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 border-t border-slate-100 pt-1.5 text-slate-600">
          {d.clientes.slice(0, 6).map((c, i) => (
            <li key={i} className="flex justify-between gap-4 tabular-nums">
              <span className="truncate">{c.name}</span>
              <span>{formatBRL(c.total)}</span>
            </li>
          ))}
          {d.clientes.length > 6 && <li className="text-xs">e mais {d.clientes.length - 6}…</li>}
        </ul>
      )}
    </div>
  );
}
