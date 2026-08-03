import { createFileRoute, Link, Outlet, useChildMatches } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowLeft, Printer, FileText, ExternalLink } from "lucide-react";

import { getOrder, getOrderPayments, type WixAddress } from "@/lib/wix.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

const search = z.object({ site: z.string().min(1) });

export const Route = createFileRoute("/admin/pedido/$orderId")({
  head: () => ({
    meta: [
      { title: "Detalhes do Pedido — Pedidos DuVin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: OrderPage,
});

function statusVariant(s: string): "default" | "secondary" | "destructive" | "outline" {
  const up = (s ?? "").toUpperCase();
  if (["APPROVED", "PAID", "FULFILLED"].includes(up)) return "default";
  if (["PENDING", "NOT_FULFILLED", "PARTIALLY_FULFILLED", "PARTIALLY_PAID"].includes(up)) return "secondary";
  if (["CANCELED", "REFUNDED", "DECLINED"].includes(up)) return "destructive";
  return "outline";
}

function formatDate(iso?: string) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  } catch { return iso; }
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-sm">{value ?? "—"}</span>
    </div>
  );
}

function OrderPage() {
  const childMatches = useChildMatches();
  if (childMatches.length > 0) return <Outlet />;
  return <OrderDetailPage />;
}

function OrderDetailPage() {
  const { orderId } = Route.useParams();
  const { site } = Route.useSearch();

  const getOrderFn = useServerFn(getOrder);
  const getPaymentsFn = useServerFn(getOrderPayments);

  const orderQ = useQuery({
    queryKey: ["wix", "order", site, orderId],
    queryFn: () => getOrderFn({ data: { siteId: site, orderId } }),
  });
  const paymentsQ = useQuery({
    queryKey: ["wix", "payments", site, orderId],
    queryFn: () => getPaymentsFn({ data: { siteId: site, orderId } }),
    staleTime: 60_000,
  });

  const order: any = orderQ.data?.order;
  const contact = order?.billingInfo?.contactDetails ?? order?.recipientInfo?.contactDetails ?? {};
  const address: Partial<WixAddress> = order?.address ?? {};
  const items: any[] = order?.lineItems ?? [];
  const hasAddress = Object.values(address).some((v) => v !== undefined && v !== "");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b print:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin" search={{ site }}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
              </Link>
            </Button>
            <h1 className="text-lg font-semibold">
              Pedido {order?.number ? `#${order.number}` : ""}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href={`/admin/pedido/${orderId}/etiqueta?site=${site}`} target="_blank" rel="noopener">
                <Printer className="mr-2 h-4 w-4" /> Imprimir etiqueta
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={`/admin/pedido/${orderId}/relatorio?site=${site}`} target="_blank" rel="noopener">
                <FileText className="mr-2 h-4 w-4" /> Relatório PDF
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href="https://www.pontelloduvin.com.br/" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" /> Voltar ao site
              </a>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-6 py-8">
        {orderQ.isLoading && <Skeleton className="h-64 w-full" />}
        {orderQ.data?.error && (
          <p className="text-sm text-destructive">{orderQ.data.error.message}</p>
        )}
        {order && (
          <>
            <Card>
              <CardHeader><CardTitle>Cliente</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Nome" value={`${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim() || "—"} />
                <Field label="Email" value={order.buyerInfo?.email ?? contact.email ?? "—"} />
                <Field label="Telefone" value={contact.phone ?? "—"} />
                <Field label="CPF" value={contact.vatId?.id ?? contact.identificationNumber ?? "—"} />
                <Field label="Empresa" value={contact.company ?? "—"} />
                <Field label="Criado em" value={formatDate(order.createdDate)} />
              </CardContent>
            </Card>

            {hasAddress && (
              <Card>
                <CardHeader><CardTitle>Endereço</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Rua" value={address.streetName ?? address.addressLine1} />
                  <Field label="Número" value={address.streetNumber} />
                  <Field label="Complemento" value={address.apt ?? address.addressLine2} />
                  <Field label="Bairro" value={address.neighborhood} />
                  <Field label="Cidade" value={address.city} />
                  <Field label="Estado" value={address.subdivisionFullname ?? address.subdivision} />
                  <Field label="CEP" value={address.postalCode} />
                  <Field label="País" value={address.countryFullname ?? address.country} />
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader><CardTitle>Status</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Badge variant={statusVariant(order.status)}>{order.status ?? "—"}</Badge>
                <Badge variant={statusVariant(order.paymentStatus)}>Pgto: {order.paymentStatus ?? "—"}</Badge>
                <Badge variant={statusVariant(order.fulfillmentStatus)}>Envio: {order.fulfillmentStatus ?? "—"}</Badge>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Itens ({items.length})</CardTitle></CardHeader>
              <CardContent>
                <ul className="divide-y rounded-md border">
                  {items.map((it, i) => (
                    <li key={it.id ?? i} className="flex items-start justify-between gap-4 p-3 text-sm">
                      <div>
                        <div className="font-medium">{it.productName?.original ?? it.productName ?? "Item"}</div>
                        <div className="text-xs text-muted-foreground">Qtd: {it.quantity ?? 1}</div>
                      </div>
                      <div className="whitespace-nowrap">
                        {it.totalPriceAfterTax?.formattedAmount ?? it.price?.formattedAmount ?? "—"}
                      </div>
                    </li>
                  ))}
                  {items.length === 0 && <li className="p-3 text-sm text-muted-foreground">Sem itens.</li>}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Pagamento</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {paymentsQ.isLoading && <Skeleton className="h-24 w-full" />}
                {paymentsQ.data?.payments.map((tx) => (
                  <div key={tx.id} className="rounded-md border p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-medium">{tx.method}</div>
                        <div className="text-xs text-muted-foreground">
                          {tx.brand ? `${tx.brand} ` : ""}{tx.lastFour ? `•••• ${tx.lastFour}` : ""}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{tx.amount}</div>
                        <Badge variant={statusVariant(tx.status)} className="mt-1">{tx.status}</Badge>
                      </div>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                      {tx.installments && tx.installments > 1 && (
                        <>
                          <dt className="text-muted-foreground">Parcelas</dt>
                          <dd className="text-right">{tx.installments}x{tx.installmentAmount ? ` de ${tx.installmentAmount}` : ""}</dd>
                        </>
                      )}
                      {tx.processingFee && (
                        <>
                          <dt className="text-muted-foreground">Taxa de processamento</dt>
                          <dd className="text-right">- {tx.processingFee}</dd>
                        </>
                      )}
                      {tx.serviceFee && (
                        <>
                          <dt className="text-muted-foreground">Taxa de serviço</dt>
                          <dd className="text-right">- {tx.serviceFee}</dd>
                        </>
                      )}
                      {tx.netAmount && (
                        <>
                          <dt className="font-medium">Líquido</dt>
                          <dd className="text-right font-semibold">{tx.netAmount}</dd>
                        </>
                      )}
                    </dl>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Resumo</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Subtotal" value={order.priceSummary?.subtotal?.formattedAmount} />
                <Field label="Frete" value={order.priceSummary?.shipping?.formattedAmount} />
                <Field label="Impostos" value={order.priceSummary?.tax?.formattedAmount} />
                <Field label="Total" value={<span className="font-semibold">{order.priceSummary?.total?.formattedAmount}</span>} />
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
