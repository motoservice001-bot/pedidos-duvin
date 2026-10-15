import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { z } from "zod";

import { listOrdersRange, PRODUCTION_SITE_ID, type WixOrderSummary } from "@/lib/wix.functions";

const search = z.object({
  site: z.string().min(1).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  print: z.string().optional(),
});

export const Route = createFileRoute("/admin/resumo")({
  head: () => ({
    meta: [
      { title: "Resumo de Pedidos" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: SummaryPage,
});

function formatDate(iso?: string) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return iso;
  }
}

function formatBRL(n: number) {
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);
  } catch {
    return `R$ ${n.toFixed(2)}`;
  }
}

function formatPhone(raw?: string) {
  if (!raw || raw === "—") return "—";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return raw;
}

function toIsoStart(d: string) {
  return new Date(`${d}T00:00:00`).toISOString();
}
function toIsoEnd(d: string) {
  return new Date(`${d}T23:59:59.999`).toISOString();
}
function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

function SummaryPage() {
  const { site: siteParam, from, to, print } = Route.useSearch();
  const site = siteParam ?? PRODUCTION_SITE_ID;
  const navigate = useNavigate({ from: Route.fullPath });
  const listFn = useServerFn(listOrdersRange);

  const q = useQuery({
    queryKey: ["wix", "orders-range", site, from ?? "", to ?? ""],
    queryFn: () =>
      listFn({
        data: {
          siteId: site,
          ...(from ? { from: toIsoStart(from) } : {}),
          ...(to ? { to: toIsoEnd(to) } : {}),
        },
      }),
  });

  const orders: WixOrderSummary[] = q.data?.orders ?? [];
  const total = orders.reduce((acc, o) => acc + (o.totalAmount || 0), 0);
  const ready = !q.isLoading;

  const fileLabel = from || to ? `Pedidos-${from ?? "inicio"}-a-${to ?? "hoje"}` : "Pedidos-todos";

  useEffect(() => {
    if (!ready) return;
    const prev = document.title;
    document.title = fileLabel;
    const t = print === "1" ? setTimeout(() => window.print(), 500) : undefined;
    return () => {
      if (t) clearTimeout(t);
      document.title = prev;
    };
  }, [ready, fileLabel, print]);

  const setRange = (nextFrom?: string, nextTo?: string) =>
    navigate({ search: { site, from: nextFrom, to: nextTo }, replace: true });

  const today = ymd(new Date());
  const last30 = ymd(new Date(Date.now() - 29 * 86400000));

  return (
    <>
      <style>{`
        @page { size: A4; margin: 12mm; }
        @media print { body { margin: 0; background: white; } .no-print { display: none !important; } }
        .report { font-family: system-ui, -apple-system, sans-serif; color: #000; font-size: 10pt; }
        .report h1 { font-size: 18pt; margin: 0 0 2mm; }
        .report table { width: 100%; border-collapse: collapse; margin-top: 4mm; }
        .report th, .report td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; font-size: 9pt; }
        .report th { background: #f5f5f5; }
        .report tfoot td { font-weight: 600; background: #f5f5f5; }
        .right { text-align: right; }
        @media screen {
          .preview-sheet { background: #fff; box-shadow: 0 10px 30px rgba(0,0,0,.15); border-radius: 4px; padding: 12mm; max-width: 210mm; margin: 0 auto; }
        }
      `}</style>

      <div className="min-h-screen bg-muted p-6 print:bg-white print:p-0">
        <div className="no-print mx-auto mb-4 flex max-w-[210mm] flex-wrap items-end gap-2">
          <div className="flex flex-col">
            <label className="text-xs text-muted-foreground">De</label>
            <input
              type="date"
              value={from ?? ""}
              onChange={(e) => setRange(e.target.value || undefined, to)}
              className="rounded border bg-background px-2 py-1 text-sm"
            />
          </div>
          <div className="flex flex-col">
            <label className="text-xs text-muted-foreground">Até</label>
            <input
              type="date"
              value={to ?? ""}
              onChange={(e) => setRange(from, e.target.value || undefined)}
              className="rounded border bg-background px-2 py-1 text-sm"
            />
          </div>
          <button onClick={() => setRange(today, today)} className="rounded border bg-background px-3 py-1.5 text-sm">
            Hoje
          </button>
          <button onClick={() => setRange(last30, today)} className="rounded border bg-background px-3 py-1.5 text-sm">
            Últimos 30 dias
          </button>
          <button onClick={() => setRange(undefined, undefined)} className="rounded border bg-background px-3 py-1.5 text-sm">
            Todos
          </button>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => window.print()} className="rounded bg-black px-3 py-1.5 text-sm text-white">
              Imprimir / Salvar PDF
            </button>
            <Link to="/admin" search={{ site }} className="rounded border bg-background px-3 py-1.5 text-sm">
              Voltar
            </Link>
            <button onClick={() => window.close()} className="rounded border bg-background px-3 py-1.5 text-sm">
              Fechar
            </button>
          </div>
        </div>

        <div className="preview-sheet">
          <div className="report">
            <h1>Pontello DuVin</h1>
            <div>
              Resumo de pedidos —{" "}
              {from || to
                ? `${from ? new Date(`${from}T00:00:00`).toLocaleDateString("pt-BR") : "início"} a ${
                    to ? new Date(`${to}T00:00:00`).toLocaleDateString("pt-BR") : "hoje"
                  }`
                : "todos os períodos"}
            </div>
            <div>Gerado em {new Date().toLocaleString("pt-BR")}</div>

            {q.isLoading && <p style={{ marginTop: "6mm" }}>Carregando…</p>}
            {q.data?.error && (
              <p style={{ marginTop: "6mm", color: "#b00" }}>{q.data.error.message} — {q.data.error.detail}</p>
            )}

            {!q.isLoading && !q.data?.error && (
              <table>
                <thead>
                  <tr>
                    <th>Pedido</th>
                    <th>Data</th>
                    <th>Cliente</th>
                    <th>Contato</th>
                    <th>Pagamento</th>
                    <th className="right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={5}>Nenhum pedido no período.</td>
                    </tr>
                  ) : (
                    orders.map((o) => (
                      <tr key={o.id}>
                        <td>#{o.number}</td>
                        <td>{formatDate(o.createdDate)}</td>
                        <td>
                          {o.buyerName}
                          {o.buyerEmail && o.buyerEmail !== "—" ? ` — ${o.buyerEmail}` : ""}
                        </td>
                        <td>{formatPhone(o.buyerPhone)}</td>
                        <td>{o.payment.paymentMethod}</td>
                        <td className="right">{o.total}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4}>{orders.length} pedido(s)</td>
                    <td className="right">{formatBRL(total)}</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
