import { createFileRoute, useNavigate, Outlet, useChildMatches } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";

import {
  listSites,
  listOrders,
  getOrder,
  getOrderPayments,
  type WixClientError,
  type WixOrderSummary,
  type WixAddress,
} from "@/lib/wix.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CreditCard, Printer, FileText, ExternalLink, Maximize2 } from "lucide-react";

const searchSchema = z.object({
  site: z.string().optional(),
  order: z.string().optional(),
});

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Pedidos Wix" },
      { name: "description", content: "Painel administrativo para pedidos recentes e clientes da loja Wix." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Admin — Pedidos Wix" },
      { property: "og:description", content: "Painel administrativo para pedidos recentes e clientes." },
    ],
  }),
  validateSearch: (s) => searchSchema.parse(s),
  component: AdminPage,
});

function statusVariant(s: string): "default" | "secondary" | "destructive" | "outline" {
  const up = s.toUpperCase();
  if (["APPROVED", "PAID", "FULFILLED"].includes(up)) return "default";
  if (["PENDING", "NOT_FULFILLED", "PARTIALLY_FULFILLED", "PARTIALLY_PAID"].includes(up)) return "secondary";
  if (["CANCELED", "REFUNDED", "DECLINED"].includes(up)) return "destructive";
  return "outline";
}

function formatDate(iso: string) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

function WixErrorNotice({ error, siteId }: { error: WixClientError; siteId?: string }) {
  return (
    <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">
      <p className="font-medium text-destructive">{error.message}</p>
      <p className="mt-1 text-muted-foreground">{error.detail}</p>
      {siteId && (
        <p className="mt-2 font-mono text-xs text-muted-foreground">Site: {siteId}</p>
      )}
    </div>
  );
}

function AdminPage() {
  const childMatches = useChildMatches();
  if (childMatches.length > 0) return <Outlet />;
  return <AdminDashboard />;
}

function AdminDashboard() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const listSitesFn = useServerFn(listSites);
  const listOrdersFn = useServerFn(listOrders);
  const getOrderFn = useServerFn(getOrder);

  const sitesQ = useQuery({
    queryKey: ["wix", "sites"],
    queryFn: () => listSitesFn(),
  });

  const sites = sitesQ.data?.sites ?? [];
  const siteIsAllowed = sites.some((s) => s.id === search.site);
  const selectedSite = siteIsAllowed ? search.site : sites[0]?.id;

  useEffect(() => {
    if (sites.length > 0 && !siteIsAllowed && sites[0]?.id) {
      navigate({ search: { ...search, site: sites[0].id }, replace: true });
    }
  }, [sites, siteIsAllowed, search, navigate]);

  const ordersQ = useQuery({
    queryKey: ["wix", "orders", selectedSite],
    queryFn: () => listOrdersFn({ data: { siteId: selectedSite! } }),
    enabled: Boolean(selectedSite),
  });

  const orderQ = useQuery({
    queryKey: ["wix", "order", selectedSite, search.order],
    queryFn: () => getOrderFn({ data: { siteId: selectedSite!, orderId: search.order! } }),
    enabled: Boolean(selectedSite && search.order),
  });

  const ordersError = ordersQ.data?.error ?? (ordersQ.isError
    ? {
        code: "request_failed" as const,
        message: "Falha ao carregar pedidos.",
        detail: (ordersQ.error as Error).message,
      }
    : null);

  const orderError = orderQ.data?.error ?? (orderQ.isError
    ? {
        code: "request_failed" as const,
        message: "Falha ao carregar o pedido.",
        detail: (orderQ.error as Error).message,
      }
    : null);

  const closeSheet = () => navigate({ search: { ...search, order: undefined } });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Painel de Pedidos</h1>
            <p className="text-sm text-muted-foreground">
              Consulte pedidos recentes e detalhes de clientes da sua loja Wix.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {sites.length > 1 ? (
              <Select
                value={selectedSite}
                onValueChange={(v) => navigate({ search: { site: v, order: undefined } })}
                disabled={sitesQ.isLoading || sites.length === 0}
              >
                <SelectTrigger className="w-[260px]">
                  <SelectValue placeholder={sitesQ.isLoading ? "Carregando sites…" : "Selecione um site"} />
                </SelectTrigger>
                <SelectContent>
                  {sites.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <span className="rounded-md border px-3 py-2 text-sm text-muted-foreground">
                {sitesQ.isLoading ? "Carregando site…" : (sites[0]?.displayName ?? "Nenhum site")}
              </span>
            )}
            <Button variant="outline" onClick={() => ordersQ.refetch()} disabled={!selectedSite || ordersQ.isFetching}>
              {ordersQ.isFetching ? "Atualizando…" : "Atualizar"}
            </Button>
            <Button variant="outline" asChild disabled={!selectedSite}>
              <a href={`/admin/resumo?site=${selectedSite ?? ""}`} target="_blank" rel="noopener">
                <FileText className="mr-2 h-4 w-4" />
                Resumo de pedidos
              </a>
            </Button>
            <Button variant="outline" asChild>
              <a
                href="https://www.pontelloduvin.com.br/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                Voltar ao site
              </a>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Card>
          <CardHeader>
            <CardTitle>Pedidos recentes</CardTitle>
          </CardHeader>
          <CardContent>
            {sitesQ.isError && (
              <p className="text-sm text-destructive">
                Falha ao carregar sites: {(sitesQ.error as Error).message}
              </p>
            )}
            {ordersError && <WixErrorNotice error={ordersError} siteId={selectedSite} />}
            {ordersQ.isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : ordersError ? null : (
              <OrdersTable
                orders={ordersQ.data?.orders ?? []}
                siteId={selectedSite}
                onOpen={(id) => navigate({ search: { ...search, order: id } })}
              />

            )}
          </CardContent>
        </Card>
      </main>

      <Sheet open={Boolean(search.order)} onOpenChange={(o) => !o && closeSheet()}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Detalhes do pedido</SheetTitle>
            <SheetDescription>
              {orderQ.isLoading ? "Carregando…" : orderQ.data?.order?.number ? `#${orderQ.data.order.number}` : ""}
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-4">
            {search.order && selectedSite && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="default" asChild>
                  <a href={`/admin/pedido/${search.order}?site=${selectedSite}`} target="_blank" rel="noopener">
                    <Maximize2 className="mr-2 h-4 w-4" /> Abrir página completa
                  </a>
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <a href={`/admin/pedido/${search.order}/etiqueta?site=${selectedSite}`} target="_blank" rel="noopener">
                    <Printer className="mr-2 h-4 w-4" /> Ver etiqueta
                  </a>
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <a href={`/admin/pedido/${search.order}/relatorio?site=${selectedSite}`} target="_blank" rel="noopener">
                    <FileText className="mr-2 h-4 w-4" /> Ver relatório PDF
                  </a>
                </Button>
              </div>
            )}
            {orderError && <WixErrorNotice error={orderError} siteId={selectedSite} />}
            {orderQ.data?.order && <OrderDetails order={orderQ.data.order} />}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function OrdersTable({
  orders,
  siteId,
  onOpen,
}: {
  orders: WixOrderSummary[];
  siteId?: string;
  onOpen: (id: string) => void;
}) {
  if (orders.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum pedido encontrado para este site.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Pedido</TableHead>
          <TableHead>Data</TableHead>
          <TableHead>Cliente</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Pagamento</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead className="text-right">Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((o) => (
          <TableRow key={o.id} className="cursor-pointer" onClick={() => onOpen(o.id)}>
            <TableCell className="font-medium">#{o.number}</TableCell>
            <TableCell>{formatDate(o.createdDate)}</TableCell>
            <TableCell>
              <div className="flex flex-col">
                <span>{o.buyerName}</span>
                <span className="text-xs text-muted-foreground">{o.buyerEmail}</span>
              </div>
            </TableCell>
            <TableCell>
              <Badge variant={statusVariant(o.status)}>{o.status}</Badge>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-2">
                <Badge variant={statusVariant(o.paymentStatus)}>{o.paymentStatus}</Badge>
                <PaymentDetailsPopover order={o} siteId={siteId} />
              </div>
            </TableCell>
            <TableCell className="text-right">{o.total}</TableCell>
            <TableCell className="text-right">
              <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                <Button asChild variant="ghost" size="icon" className="h-7 w-7" title="Ver prévia da etiqueta de envio">
                  <a href={`/admin/pedido/${o.id}/etiqueta?site=${siteId ?? ""}`} target="_blank" rel="noopener" aria-label="Ver etiqueta">
                    <Printer className="h-4 w-4" />
                  </a>
                </Button>
                <Button asChild variant="ghost" size="icon" className="h-7 w-7" title="Ver prévia do relatório PDF">
                  <a href={`/admin/pedido/${o.id}/relatorio?site=${siteId ?? ""}`} target="_blank" rel="noopener" aria-label="Ver relatório">
                    <FileText className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function paymentTypeLabel(method: string, offline: boolean) {
  const m = method.toLowerCase();
  if (offline) return "À vista (offline)";
  if (m.includes("pix")) return "PIX — à vista";
  if (m.includes("boleto")) return "Boleto — à vista";
  if (m.includes("cart") || m.includes("card") || m.includes("credit") || m.includes("débito") || m.includes("debit")) {
    // Wix API não retorna número de parcelas; sinalizamos como não informado.
    return m.includes("débito") || m.includes("debit") ? "Débito — à vista" : "Crédito (parcelamento não informado)";
  }
  if (m.includes("cash") || m.includes("dinheiro")) return "Dinheiro — à vista";
  return method;
}

function PaymentDetailsPopover({
  order,
  siteId,
}: {
  order: WixOrderSummary;
  siteId?: string;
}) {
  const [open, setOpen] = useState(false);
  const p = order.payment;
  const getPaymentsFn = useServerFn(getOrderPayments);
  const paymentsQ = useQuery({
    queryKey: ["wix", "payments", siteId, order.id],
    queryFn: () => getPaymentsFn({ data: { siteId: siteId!, orderId: order.id } }),
    enabled: Boolean(open && siteId),
    staleTime: 60_000,
  });

  const finRows: Array<[string, string | undefined]> = [
    ["Subtotal", p.subtotalFormatted],
    ["Frete", p.shippingFormatted],
    ["Impostos", p.taxFormatted],
    ["Desconto", p.discountFormatted ? `- ${p.discountFormatted}` : undefined],
    ["Pago", p.paid?.formattedAmount],
    ["Autorizado", p.authorized?.formattedAmount],
    ["Pendente", p.pending?.formattedAmount],
    ["Reembolsado", p.refunded?.formattedAmount],
    ["Reembolso pendente", p.pendingRefund?.formattedAmount],
    ["Chargeback", p.chargeback?.formattedAmount],
    ["Reversão chargeback", p.chargebackReversal?.formattedAmount],
    ["Taxas da plataforma", p.platformFees?.formattedAmount],
    ["Saldo em aberto", p.balance?.formattedAmount],
  ];
  const isZero = (v?: string) => !v || v === "R$0,00" || v === "0" || v === "0.00" || v === "- R$0,00";
  const shownFin = finRows.filter(([label, v]) => label === "Subtotal" || !isZero(v));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={(e) => e.stopPropagation()}
          aria-label="Ver detalhes do pagamento"
          title="Detalhes do pagamento"
        >
          <CreditCard className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-96 max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Pagamento do pedido
            </p>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
              <span className="text-xs text-muted-foreground">Canal: {p.channel}</span>
            </div>
          </div>

          <section>
            <h4 className="mb-2 text-sm font-semibold">Forma de pagamento</h4>
            {paymentsQ.isLoading && <Skeleton className="h-14 w-full" />}
            {paymentsQ.isError && (
              <p className="text-xs text-destructive">
                {(paymentsQ.error as Error).message}
              </p>
            )}
            {paymentsQ.data?.error && <WixErrorNotice error={paymentsQ.data.error} siteId={siteId} />}
            {paymentsQ.data && !paymentsQ.data.error && paymentsQ.data.payments.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Nenhuma transação registrada para este pedido.
              </p>
            )}
            <ul className="space-y-2">
              {paymentsQ.data?.payments.map((tx) => (
                <li key={tx.id} className="rounded-md border p-2 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-medium">{tx.method}</div>
                      <div className="text-xs text-muted-foreground">
                        {paymentTypeLabel(tx.method, tx.offline)}
                      </div>
                    </div>
                    <div className="whitespace-nowrap text-right">
                      <div className="font-semibold">{tx.amount}</div>
                      <Badge variant={statusVariant(tx.status)} className="mt-1">
                        {tx.status}
                      </Badge>
                    </div>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {tx.brand && (
                      <>
                        <dt>Bandeira</dt>
                        <dd className="text-right capitalize text-foreground">{tx.brand}</dd>
                      </>
                    )}
                    {tx.lastFour && (
                      <>
                        <dt>Final</dt>
                        <dd className="text-right text-foreground">•••• {tx.lastFour}</dd>
                      </>
                    )}
                    {tx.provider && (
                      <>
                        <dt>Provedor</dt>
                        <dd className="text-right text-foreground">{tx.provider}</dd>
                      </>
                    )}
                    <dt>Modalidade</dt>
                    <dd className="text-right text-foreground">
                      {tx.offline ? "Offline" : "Online"}
                    </dd>
                    {tx.installments !== undefined && (
                      <>
                        <dt>Parcelas</dt>
                        <dd className="text-right text-foreground">
                          {tx.installments <= 1
                            ? "1x (à vista)"
                            : `${tx.installments}x${tx.installmentAmount ? ` de ${tx.installmentAmount}` : ""}`}
                        </dd>
                      </>
                    )}
                    {tx.processingFee && (
                      <>
                        <dt>
                          Taxa de processamento
                          {tx.processingFeeEstimated ? " (estimada)" : ""}
                          {tx.processingFeeRatePct ? ` · ${tx.processingFeeRatePct.toFixed(2)}%` : ""}
                        </dt>
                        <dd className="text-right text-foreground">- {tx.processingFee}</dd>
                      </>
                    )}
                    {tx.serviceFee && (
                      <>
                        <dt>Taxa de serviço</dt>
                        <dd className="text-right text-foreground">- {tx.serviceFee}</dd>
                      </>
                    )}
                    {tx.netAmount && (
                      <>
                        <dt className="font-medium">
                          Líquido{tx.netAmountEstimated ? " (estimado)" : ""}
                        </dt>
                        <dd className="text-right font-semibold text-foreground">{tx.netAmount}</dd>
                      </>
                    )}
                    {tx.chargebacksCount > 0 && (
                      <>
                        <dt>Chargebacks</dt>
                        <dd className="text-right text-foreground">{tx.chargebacksCount}</dd>
                      </>
                    )}
                    {tx.gatewayTransactionId && (
                      <>
                        <dt>ID gateway</dt>
                        <dd className="truncate text-right font-mono text-foreground" title={tx.gatewayTransactionId}>
                          {tx.gatewayTransactionId.slice(0, 10)}…
                        </dd>
                      </>
                    )}
                  </dl>
                  {tx.dashboardLink && (
                    <a
                      href={tx.dashboardLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-block text-xs text-primary underline"
                    >
                      Ver valores exatos no painel do Wix →
                    </a>
                  )}
                  {tx.netAmountEstimated && (
                    <p className="mt-1 text-[10px] italic text-muted-foreground">
                      A API pública do Wix não expõe taxa e líquido reais. Os valores acima são estimados; use o link do painel para os oficiais.
                    </p>
                  )}

                </li>
              ))}
            </ul>
          </section>

          {(p.discountFormatted || (p.discountNames?.length ?? 0) > 0 || p.couponCode) && (
            <section>
              <h4 className="mb-2 text-sm font-semibold">Desconto aplicado</h4>
              <div className="rounded-md border p-2 text-sm">
                {p.discountFormatted && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Valor</span>
                    <span className="font-medium">- {p.discountFormatted}</span>
                  </div>
                )}
                {p.couponCode && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Cupom</span>
                    <span className="font-mono">{p.couponCode}</span>
                  </div>
                )}
                {p.discountNames && p.discountNames.length > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Promoção</span>
                    <span>{p.discountNames.join(", ")}</span>
                  </div>
                )}
              </div>
            </section>
          )}

          <section>
            <h4 className="mb-2 text-sm font-semibold">Movimentação financeira</h4>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
              {shownFin.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium">{value ?? "—"}</dd>
                </div>
              ))}
              <div className="contents">
                <dt className="text-muted-foreground">Total do pedido</dt>
                <dd className="text-right font-semibold">{p.totalFormatted}</dd>
              </div>
            </dl>
          </section>

          {paymentsQ.data && paymentsQ.data.refunds.length > 0 && (
            <section>
              <h4 className="mb-2 text-sm font-semibold">Reembolsos</h4>
              <ul className="space-y-1 text-sm">
                {paymentsQ.data.refunds.map((r) => (
                  <li key={r.id} className="flex items-start justify-between gap-2 rounded-md border p-2">
                    <div>
                      <div className="font-medium">{r.amount}</div>
                      {r.reason && (
                        <div className="text-xs text-muted-foreground">{r.reason}</div>
                      )}
                    </div>
                    <Badge variant={statusVariant(r.status)}>{r.status}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}


function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-sm">{value ?? "—"}</span>
    </div>
  );
}

function OrderDetails({ order }: { order: any }) {
  const contact =
    order.billingInfo?.contactDetails ?? order.recipientInfo?.contactDetails ?? {};
  const rawAddress =
    order.address ??
    order.shippingInfo?.logistics?.shippingDestination?.address ??
    order.recipientInfo?.address ??
    order.billingInfo?.address ??
    {};
  const address: Partial<WixAddress> = rawAddress;
  const items: any[] = order.lineItems ?? [];
  const total =
    order.priceSummary?.total?.formattedAmount ?? order.priceSummary?.total?.amount ?? "—";
  const subtotal =
    order.priceSummary?.subtotal?.formattedAmount ?? order.priceSummary?.subtotal?.amount ?? "—";
  const shipping =
    order.priceSummary?.shipping?.formattedAmount ?? order.priceSummary?.shipping?.amount ?? "—";
  const tax =
    order.priceSummary?.tax?.formattedAmount ?? order.priceSummary?.tax?.amount ?? "—";
  const [selectedOpen, setSelectedOpen] = useState(true);

  const hasAddress = Object.values(address).some((v) => v !== undefined && v !== "");

  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-3 text-sm font-semibold">Cliente</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nome" value={`${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim() || "—"} />
          <Field label="Email" value={order.buyerInfo?.email ?? contact.email ?? "—"} />
          <Field label="Telefone" value={contact.phone ?? "—"} />
          <Field label="CPF" value={contact.vatId?.id ?? contact.identificationNumber ?? "—"} />
          <Field label="Empresa" value={contact.company ?? "—"} />
        </div>
      </section>

      {hasAddress && (
        <section>
          <h3 className="mb-3 text-sm font-semibold">Endereço</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Rua" value={address.streetName ?? address.addressLine1} />
            <Field label="Número" value={address.streetNumber} />
            <Field label="Complemento" value={address.apt ?? address.addressLine2} />
            <Field label="Bairro" value={address.neighborhood} />
            <Field label="Cidade" value={address.city} />
            <Field label="Estado" value={address.subdivisionFullname ?? address.subdivision} />
            <Field label="CEP" value={address.postalCode} />
            <Field label="País" value={address.countryFullname ?? address.country} />
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-3 text-sm font-semibold">Status</h3>
        <div className="flex flex-wrap gap-2">
          <Badge variant={statusVariant(order.status ?? "")}>{order.status ?? "—"}</Badge>
          <Badge variant={statusVariant(order.paymentStatus ?? "")}>Pgto: {order.paymentStatus ?? "—"}</Badge>
          <Badge variant={statusVariant(order.fulfillmentStatus ?? "")}>Envio: {order.fulfillmentStatus ?? "—"}</Badge>
        </div>
      </section>

      <section>
        <button
          className="mb-3 text-sm font-semibold underline-offset-4 hover:underline"
          onClick={() => setSelectedOpen((v) => !v)}
        >
          Itens ({items.length}) {selectedOpen ? "▾" : "▸"}
        </button>
        {selectedOpen && (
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
        )}
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold">Resumo</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Subtotal" value={subtotal} />
          <Field label="Frete" value={shipping} />
          <Field label="Impostos" value={tax} />
          <Field label="Total" value={<span className="font-semibold">{total}</span>} />
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold">Metadados</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="ID" value={<span className="font-mono text-xs">{order.id}</span>} />
          <Field label="Criado em" value={formatDate(order.createdDate ?? "")} />
        </div>
      </section>
    </div>
  );
}
