import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { z } from "zod";

import { getOrder, type WixAddress } from "@/lib/wix.functions";

const search = z.object({ site: z.string().min(1), print: z.string().optional() });

export const Route = createFileRoute("/admin/pedido/$orderId/etiqueta")({
  head: () => ({
    meta: [
      { title: "Etiqueta de Envio" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: LabelPage,
});

function LabelPage() {
  const { orderId } = Route.useParams();
  const { site, print } = Route.useSearch();
  const getOrderFn = useServerFn(getOrder);
  const orderQ = useQuery({
    queryKey: ["wix", "order", site, orderId],
    queryFn: () => getOrderFn({ data: { siteId: site, orderId } }),
  });

  const orderNumber = (orderQ.data?.order as any)?.number ?? orderId;
  useEffect(() => {
    if (orderQ.data?.order) {
      const prev = document.title;
      document.title = `Pedido-${orderNumber}-etiqueta`;
      const t = print === "1" ? setTimeout(() => window.print(), 400) : undefined;
      return () => {
        if (t) clearTimeout(t);
        document.title = prev;
      };
    }
  }, [orderQ.data, orderNumber, print]);


  const order: any = orderQ.data?.order;
  const contact = order?.billingInfo?.contactDetails ?? order?.recipientInfo?.contactDetails ?? {};
  const address: Partial<WixAddress> = order?.address ?? {};
  const items: any[] = order?.lineItems ?? [];
  const totalQty = items.reduce((s, it) => s + (it.quantity ?? 1), 0);
  const name = `${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim();

  return (
    <>
      <style>{`
        @page { size: 100mm 150mm; margin: 4mm; }
        @media print {
          body { margin: 0; background: white; }
          .no-print { display: none !important; }
        }
        .label {
          width: 92mm; min-height: 142mm;
          font-family: system-ui, -apple-system, sans-serif;
          font-size: 10pt; color: #000; padding: 2mm;
          border: 1px solid #000;
        }
        .label h2 { margin: 0 0 2mm; font-size: 11pt; border-bottom: 1px solid #000; padding-bottom: 1mm; }
        .label .sec { margin-bottom: 3mm; }
        .label .sec-title { font-size: 8pt; font-weight: 700; text-transform: uppercase; color: #444; }
        .label .big { font-size: 12pt; font-weight: 700; }
        .label .row { display: flex; justify-content: space-between; gap: 6mm; }
        @media screen {
          .preview-sheet { background: #fff; box-shadow: 0 10px 30px rgba(0,0,0,.15); padding: 4mm; border-radius: 4px; }
        }
      `}</style>
      <div className="min-h-screen bg-muted p-6 print:bg-white print:p-0 flex flex-col items-center">
        <div className="no-print mb-4 flex flex-wrap items-center justify-center gap-2">
          <span className="mr-2 text-sm text-muted-foreground">Prévia da etiqueta</span>
          <button onClick={() => window.print()} className="rounded bg-black px-3 py-1.5 text-sm text-white">
            Imprimir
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
        {orderQ.isLoading && <p>Carregando…</p>}
        {order && (
          <div className="label">
            <h2>PONTELLO DUVIN</h2>
            <div className="sec">
              <div className="sec-title">Remetente</div>
              <div>Pontello DuVin</div>
              <div>www.pontelloduvin.com.br</div>
            </div>
            <div className="sec">
              <div className="sec-title">Destinatário</div>
              <div className="big">{name || "—"}</div>
              {contact.phone && <div>Tel: {contact.phone}</div>}
              <div>
                {address.streetName ?? address.addressLine1 ?? ""}
                {address.streetNumber ? `, ${address.streetNumber}` : ""}
                {(address.apt ?? address.addressLine2) ? ` - ${address.apt ?? address.addressLine2}` : ""}
              </div>
              {address.neighborhood && <div>Bairro: {address.neighborhood}</div>}
              <div>
                {address.city ?? ""}{address.subdivision ? ` / ${address.subdivision}` : ""}
              </div>
              <div>CEP: {address.postalCode ?? "—"}</div>
              <div>{address.countryFullname ?? address.country ?? ""}</div>
            </div>
            <div className="sec row">
              <div>
                <div className="sec-title">Pedido</div>
                <div className="big">#{order.number}</div>
              </div>
              <div>
                <div className="sec-title">Volumes / Itens</div>
                <div className="big">{totalQty}</div>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    </>
  );
}
