import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { z } from "zod";

import { getOrder, getOrderPayments, type WixAddress } from "@/lib/wix.functions";

const search = z.object({ site: z.string().min(1), print: z.string().optional() });

export const Route = createFileRoute("/admin/pedido/$orderId/relatorio")({
  head: () => ({
    meta: [
      { title: "Relatório do Pedido" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: ReportPage,
});

function formatDate(iso?: string) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleString("pt-BR"); } catch { return iso; }
}

function ReportPage() {
  const { orderId } = Route.useParams();
  const { site, print } = Route.useSearch();
  const getOrderFn = useServerFn(getOrder);
  const getPaymentsFn = useServerFn(getOrderPayments);

  const orderQ = useQuery({
    queryKey: ["wix", "order", site, orderId],
    queryFn: () => getOrderFn({ data: { siteId: site, orderId } }),
  });
  const paymentsQ = useQuery({
    queryKey: ["wix", "payments", site, orderId],
    queryFn: () => getPaymentsFn({ data: { siteId: site, orderId } }),
  });

  const ready = orderQ.data?.order && !paymentsQ.isLoading;
  const orderNumber = (orderQ.data?.order as any)?.number ?? orderId;
  useEffect(() => {
    if (ready) {
      const prev = document.title;
      document.title = `Pedido-${orderNumber}-relatorio`;
      const t = print === "1" ? setTimeout(() => window.print(), 500) : undefined;
      return () => {
        if (t) clearTimeout(t);
        document.title = prev;
      };
    }
  }, [ready, orderNumber, print]);


  const order: any = orderQ.data?.order;
  const contact = order?.billingInfo?.contactDetails ?? order?.recipientInfo?.contactDetails ?? {};
  const address: Partial<WixAddress> = order?.address ?? {};
  const items: any[] = order?.lineItems ?? [];

  return (
    <>
      <style>{`
        @page { size: A4; margin: 15mm; }
        @media print { body { margin: 0; background: white; } .no-print { display: none !important; } }
        .report { max-width: 180mm; margin: 0 auto; font-family: system-ui, -apple-system, sans-serif; color: #000; font-size: 10pt; }
        .report h1 { font-size: 18pt; margin: 0 0 4mm; }
        .report h2 { font-size: 12pt; margin: 6mm 0 2mm; border-bottom: 1px solid #000; padding-bottom: 1mm; }
        .report table { width: 100%; border-collapse: collapse; margin-top: 2mm; }
        .report th, .report td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; font-size: 9.5pt; }
        .report th { background: #f5f5f5; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm 6mm; }
        .grid > div span:first-child { display: block; font-size: 8pt; text-transform: uppercase; color: #666; }
        .right { text-align: right; }
        @media screen {
          .preview-sheet { background: #fff; box-shadow: 0 10px 30px rgba(0,0,0,.15); border-radius: 4px; padding: 15mm; max-width: 210mm; margin: 0 auto; }
        }
      `}</style>
      <div className="min-h-screen bg-muted p-6 print:bg-white print:p-0">
        <div className="no-print mb-4 flex flex-wrap items-center justify-center gap-2">
          <span className="mr-2 text-sm text-muted-foreground">Prévia do relatório</span>
          <button onClick={() => window.print()} className="rounded bg-black px-3 py-1.5 text-sm text-white">
            Imprimir / Salvar PDF
          </button>
          <Link
            to="/admin/pedido/$orderId"
            params={{ orderId }}
            search={{ site }}
            className="rounded border bg-background px-3 py-1.5 text-sm"
          >
            Voltar ao pedido
          </Link>
          <button onClick={() => window.close()} className="rounded border bg-background px-3 py-1.5 text-sm">
            Fechar
          </button>
        </div>
        <div className="preview-sheet">
        {orderQ.isLoading && <p className="text-center">Carregando…</p>}
        {order && (
          <div className="report">
            <div className="flex items-start justify-between">
              <div>
                <h1>Pontello DuVin</h1>
                <div>Relatório do pedido #{order.number}</div>
              </div>
              <div className="right">
                <div><strong>Data:</strong> {formatDate(order.createdDate)}</div>
                <div><strong>Status:</strong> {order.status}</div>
                <div><strong>Pgto:</strong> {order.paymentStatus}</div>
                <div><strong>Envio:</strong> {order.fulfillmentStatus}</div>
              </div>
            </div>

            <h2>Cliente</h2>
            <div className="grid">
              <div><span>Nome</span>{`${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim() || "—"}</div>
              <div><span>Email</span>{order.buyerInfo?.email ?? contact.email ?? "—"}</div>
              <div><span>Telefone</span>{contact.phone ?? "—"}</div>
              <div><span>CPF</span>{contact.vatId?.id ?? contact.identificationNumber ?? "—"}</div>
              <div><span>Empresa</span>{contact.company ?? "—"}</div>
            </div>

            <h2>Endereço</h2>
            <div className="grid">
              <div><span>Rua</span>{address.streetName ?? address.addressLine1 ?? "—"}</div>
              <div><span>Número</span>{address.streetNumber ?? "—"}</div>
              <div><span>Complemento</span>{address.apt ?? address.addressLine2 ?? "—"}</div>
              <div><span>Bairro</span>{address.neighborhood ?? "—"}</div>
              <div><span>Cidade</span>{address.city ?? "—"}</div>
              <div><span>Estado</span>{address.subdivisionFullname ?? address.subdivision ?? "—"}</div>
              <div><span>CEP</span>{address.postalCode ?? "—"}</div>
              <div><span>País</span>{address.countryFullname ?? address.country ?? "—"}</div>
            </div>

            <h2>Itens</h2>
            <table>
              <thead>
                <tr><th>Produto</th><th className="right">Qtd</th><th className="right">Total</th></tr>
              </thead>
              <tbody>
                {items.map((it, i) => (
                  <tr key={it.id ?? i}>
                    <td>{it.productName?.original ?? it.productName ?? "Item"}</td>
                    <td className="right">{it.quantity ?? 1}</td>
                    <td className="right">{it.totalPriceAfterTax?.formattedAmount ?? it.price?.formattedAmount ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h2>Pagamento</h2>
            <table>
              <thead>
                <tr>
                  <th>Método</th>
                  <th className="right">Valor</th>
                  <th className="right">Parcelas</th>
                  <th className="right">Taxa proc.</th>
                  <th className="right">Taxa serv.</th>
                  <th className="right">Líquido</th>
                </tr>
              </thead>
              <tbody>
                {paymentsQ.data?.payments?.length ? (
                  paymentsQ.data.payments.map((tx) => (
                    <tr key={tx.id}>
                      <td>{tx.method}{tx.brand ? ` (${tx.brand})` : ""}{tx.lastFour ? ` •••• ${tx.lastFour}` : ""}</td>
                      <td className="right">{tx.amount}</td>
                      <td className="right">{tx.installments && tx.installments > 1 ? `${tx.installments}x${tx.installmentAmount ? ` de ${tx.installmentAmount}` : ""}` : "—"}</td>
                      <td className="right">{tx.processingFee ? `- ${tx.processingFee}` : "—"}</td>
                      <td className="right">{tx.serviceFee ? `- ${tx.serviceFee}` : "—"}</td>
                      <td className="right"><strong>{tx.netAmount ?? "—"}</strong></td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td>{order.paymentStatus ?? "—"}</td>
                    <td className="right">{order.priceSummary?.total?.formattedAmount ?? "—"}</td>
                    <td className="right">—</td>
                    <td className="right">—</td>
                    <td className="right">—</td>
                    <td className="right">—</td>
                  </tr>
                )}
              </tbody>

            </table>

            <h2>Resumo</h2>
            <div className="grid">
              <div><span>Subtotal</span>{order.priceSummary?.subtotal?.formattedAmount ?? "—"}</div>
              <div><span>Frete</span>{order.priceSummary?.shipping?.formattedAmount ?? "—"}</div>
              <div><span>Impostos</span>{order.priceSummary?.tax?.formattedAmount ?? "—"}</div>
              <div><span>Total</span><strong>{order.priceSummary?.total?.formattedAmount ?? "—"}</strong></div>
            </div>
          </div>
        )}
        </div>
      </div>
    </>
  );
}
