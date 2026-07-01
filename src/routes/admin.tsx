import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";

import {
  listSites,
  listOrders,
  getOrder,
  getOrderPayments,
  type WixOrderSummary,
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
import { CreditCard } from "lucide-react";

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

function AdminPage() {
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
  const selectedSite = search.site ?? sites[0]?.id;

  useEffect(() => {
    if (!search.site && sites[0]?.id) {
      navigate({ search: { ...search, site: sites[0].id }, replace: true });
    }
  }, [sites, search, navigate]);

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
            <Button variant="outline" onClick={() => ordersQ.refetch()} disabled={!selectedSite || ordersQ.isFetching}>
              {ordersQ.isFetching ? "Atualizando…" : "Atualizar"}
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
            {ordersQ.isError && (
              <p className="text-sm text-destructive">
                Falha ao carregar pedidos: {(ordersQ.error as Error).message}
              </p>
            )}
            {ordersQ.isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <OrdersTable
                orders={ordersQ.data?.orders ?? []}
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
          <div className="mt-6">
            {orderQ.isError && (
              <p className="text-sm text-destructive">{(orderQ.error as Error).message}</p>
            )}
            {orderQ.data?.order && <OrderDetails order={orderQ.data.order} />}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function OrdersTable({
  orders,
  onOpen,
}: {
  orders: WixOrderSummary[];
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
                <PaymentDetailsPopover order={o} />
              </div>
            </TableCell>
            <TableCell className="text-right">{o.total}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function PaymentDetailsPopover({ order }: { order: WixOrderSummary }) {
  const p = order.payment;
  const rows: Array<[string, string | undefined]> = [
    ["Pago", p.paid?.formattedAmount],
    ["Autorizado", p.authorized?.formattedAmount],
    ["Pendente", p.pending?.formattedAmount],
    ["Reembolsado", p.refunded?.formattedAmount],
    ["Reembolso pendente", p.pendingRefund?.formattedAmount],
    ["Chargeback", p.chargeback?.formattedAmount],
    ["Reversão chargeback", p.chargebackReversal?.formattedAmount],
    ["Taxas da plataforma", p.platformFees?.formattedAmount],
    ["Líquido (menos taxas)", p.totalMinusPlatformFees?.formattedAmount],
    ["Saldo em aberto", p.balance?.formattedAmount],
  ];
  const visible = rows.filter(([, v]) => v && v !== "R$0,00" && v !== "0" && v !== "0.00");
  const shown = visible.length > 0 ? visible : rows.slice(0, 2);

  return (
    <Popover>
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
        className="w-72"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Pagamento</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
              <span className="text-xs text-muted-foreground">Canal: {p.channel}</span>
            </div>
          </div>
          <div className="border-t pt-3">
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
              {shown.map(([label, value]) => (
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
          </div>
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
  const address = order.billingInfo?.address ?? order.recipientInfo?.address ?? {};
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

  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-3 text-sm font-semibold">Cliente</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nome" value={`${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim() || "—"} />
          <Field label="Email" value={order.buyerInfo?.email ?? contact.email ?? "—"} />
          <Field label="Telefone" value={contact.phone ?? "—"} />
          <Field label="Empresa" value={contact.company ?? "—"} />
        </div>
      </section>

      {address && Object.keys(address).length > 0 && (
        <section>
          <h3 className="mb-3 text-sm font-semibold">Endereço</h3>
          <p className="text-sm text-muted-foreground">
            {[address.addressLine1, address.addressLine2, address.city, address.subdivision, address.postalCode, address.country]
              .filter(Boolean)
              .join(", ") || "—"}
          </p>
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
