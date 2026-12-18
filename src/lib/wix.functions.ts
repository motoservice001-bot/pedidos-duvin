import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/wix";

class WixApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = "WixApiError";
    this.status = status;
    this.body = body;
  }
}

export interface WixClientError {
  code: "permission_denied" | "configuration_missing" | "request_failed";
  message: string;
  detail: string;
}

function toWixClientError(error: unknown): WixClientError {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const status = error instanceof WixApiError ? error.status : undefined;
  const lower = rawMessage.toLowerCase();

  if (lower.includes("not configured")) {
    return {
      code: "configuration_missing",
      message: "Conexão Wix não configurada para este ambiente.",
      detail: rawMessage,
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes("permission denied") ||
    lower.includes("insufficient") ||
    lower.includes("forbidden") ||
    lower.includes("unauthorized")
  ) {
    return {
      code: "permission_denied",
      message: "A conexão Wix não tem permissão para ler pedidos deste site.",
      detail:
        "No Wix, atualize a chave/API da conexão com permissões de leitura de pedidos e transações, e confirme o acesso ao site selecionado.",
    };
  }

  return {
    code: "request_failed",
    message: "Não foi possível consultar os dados no Wix.",
    detail: rawMessage,
  };
}

function authHeaders(extra: Record<string, string> = {}) {
  const lovable = process.env.LOVABLE_API_KEY;
  const wix = process.env.WIX_API_KEY;
  if (!lovable) throw new Error("LOVABLE_API_KEY is not configured");
  if (!wix) throw new Error("WIX_API_KEY is not configured");
  return {
    Authorization: `Bearer ${lovable}`,
    "X-Connection-Api-Key": wix,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function wixFetch(path: string, init: RequestInit & { siteId?: string } = {}) {
  // Nenhum dado da loja sai do servidor sem login no ERP.
  const { exigirAutenticacao } = await import("./auth-guard.server");
  await exigirAutenticacao();
  const { siteId, headers, ...rest } = init;
  const res = await fetch(`${GATEWAY_URL}${path}`, {
    ...rest,
    headers: authHeaders({
      ...(siteId ? { "wix-site-id": siteId } : {}),
      ...(headers as Record<string, string> | undefined),
    }),
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* keep raw */
  }
  if (!res.ok) {
    const message =
      (body as { message?: string })?.message ?? `Wix request failed (${res.status})`;
    throw new WixApiError(res.status, `${message}`, body);
  }
  return body as any;
}

export interface WixSite {
  id: string;
  displayName: string;
  name?: string;
  viewUrl?: string;
  published?: boolean;
}

export const listSites = createServerFn({ method: "GET" }).handler(async () => {
  const data = await wixFetch("/site-list/v2/sites/query", {
    method: "POST",
    body: JSON.stringify({ query: { cursorPaging: { limit: 100 } } }),
  });
  const sites: WixSite[] = (data.sites ?? []).map((s: any) => ({
    id: s.id,
    displayName: s.displayName ?? s.name ?? s.id,
    name: s.name,
    viewUrl: s.viewUrl,
    published: s.published,
  }));
  // Somente o site de produção (www.pontelloduvin.com.br). As cópias
  // ("Pontello Duvin (cópia)", "Pontello Duvin Vinhos") não têm permissão
  // de leitura de pedidos e causavam erro de permissão no painel.
  const ALLOWED_ID = "01c4e7df-9055-44cb-9ab7-668e1a5e0769";
  const ALLOWED_NAME = "pontello-duvin";
  const filtered = sites.filter(
    (s) => s.id === ALLOWED_ID || (s.name ?? "").toLowerCase() === ALLOWED_NAME,
  );
  return { sites: filtered.length > 0 ? filtered : sites };

});

export interface WixMoney {
  amount: string;
  formattedAmount: string;
}

export interface WixAddress {
  addressLine1?: string;
  addressLine2?: string;
  streetNumber?: string;
  streetName?: string;
  apt?: string;
  neighborhood?: string;
  city?: string;
  subdivision?: string;
  subdivisionFullname?: string;
  postalCode?: string;
  country?: string;
  countryFullname?: string;
  formatted?: string;
}

export interface WixPaymentInfo {
  status: string;
  channel: string;
  paymentMethod?: string;
  paid?: WixMoney;
  authorized?: WixMoney;
  refunded?: WixMoney;
  pending?: WixMoney;
  pendingRefund?: WixMoney;
  chargeback?: WixMoney;
  chargebackReversal?: WixMoney;
  balance?: WixMoney;
  platformFees?: WixMoney;
  totalMinusPlatformFees?: WixMoney;
  currency: string;
  totalFormatted: string;
  subtotalFormatted?: string;
  shippingFormatted?: string;
  taxFormatted?: string;
  discountFormatted?: string;
  discountNames?: string[];
  couponCode?: string;
}

export interface WixOrderSummary {
  id: string;
  number: string;
  createdDate: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  total: string;
  totalAmount: number;
  currency: string;
  buyerEmail: string;
  buyerName: string;
  buyerPhone: string;
  channel: string;
  payment: WixPaymentInfo;
}

function normalizeWixAddress(raw: any): WixAddress | undefined {
  if (!raw || typeof raw !== "object") return undefined;

  const street = raw.streetAddress ?? {};
  const addressLine1 =
    raw.addressLine1 ||
    (street.name && street.number ? `${street.name}, ${street.number}` : street.name) ||
    raw.addressLine ||
    raw.formattedAddress ||
    "";
  const addressLine2 =
    raw.addressLine2 || (street.apt ? `Apt ${street.apt}` : "") || "";
  const streetNumber = street.number || raw.streetNumber || "";
  const streetName = street.name || raw.streetName || "";
  const apt = street.apt || "";

  return {
    addressLine1: addressLine1 || undefined,
    addressLine2: addressLine2 || undefined,
    streetNumber: streetNumber || undefined,
    streetName: streetName || undefined,
    apt: apt || undefined,
    neighborhood: raw.neighborhood || raw.addressLine3 || undefined,
    city: raw.city || undefined,
    subdivision: raw.subdivision || undefined,
    subdivisionFullname: raw.subdivisionFullname || undefined,
    postalCode: raw.postalCode || undefined,
    country: raw.country || undefined,
    countryFullname: raw.countryFullname || undefined,
    formatted: raw.formattedAddress || undefined,
  };
}

function getOrderAddress(order: any): WixAddress | undefined {
  const sources = [
    order.shippingInfo?.logistics?.shippingDestination?.address,
    order.recipientInfo?.address,
    order.billingInfo?.address,
  ];
  for (const source of sources) {
    const normalized = normalizeWixAddress(source);
    if (normalized && Object.values(normalized).some((v) => v !== undefined && v !== "")) {
      return normalized;
    }
  }
  return undefined;
}

function formatPaymentMethod(raw?: string): string {
  if (!raw) return "—";
  const key = raw.trim().toLowerCase().replace(/\s+/g, "").replace(/[_-]/g, "");
  const map: Record<string, string> = {
    creditcard: "Cartão de crédito",
    credit: "Cartão de crédito",
    card: "Cartão",
    debit: "Cartão de débito",
    debitcard: "Cartão de débito",
    pix: "PIX",
    boleto: "Boleto",
    boletoentrega: "Boleto",
    banktransfer: "Transferência bancária",
    transfer: "Transferência bancária",
    wallet: "Carteira digital",
    mercadopago: "Mercado Pago",
    paypal: "PayPal",
    pagseguro: "PagSeguro",
    stripe: "Stripe",
    cash: "Dinheiro",
    offline: "Pagamento offline",
    free: "Gratuito",
    other: "Outro",
  };
  return map[key] ?? raw;
}

function getPaymentMethod(o: any): string {
  const raw =
    o.paymentInfo?.paymentMethod ??
    o.paymentInfo?.paymentMethodName ??
    o.latestPaymentInfo?.paymentMethod ??
    o.latestPaymentInfo?.paymentMethodName ??
    o.paymentMethod ??
    o.paymentMethodName ??
    "";
  return formatPaymentMethod(raw);
}

function mapOrder(o: any): WixOrderSummary {
  const contact = o.billingInfo?.contactDetails ?? o.recipientInfo?.contactDetails ?? {};
  const first = contact.firstName ?? "";
  const last = contact.lastName ?? "";
  const bs = o.balanceSummary ?? {};
  const totalFormatted =
    o.priceSummary?.total?.formattedAmount ?? o.priceSummary?.total?.amount ?? "—";
  const discountAmount =
    o.priceSummary?.discount?.formattedAmount ??
    o.priceSummary?.discount?.amount ??
    undefined;
  const discountNames = (o.appliedDiscounts ?? [])
    .map((d: any) => d.coupon?.name ?? d.merchantDiscount?.name ?? d.discountRule?.name)
    .filter(Boolean);
  const couponCode = (o.appliedDiscounts ?? [])
    .map((d: any) => d.coupon?.code)
    .filter(Boolean)[0];
  return {
    id: o.id,
    number: o.number ?? o.id?.slice(0, 8),
    createdDate: o.createdDate ?? "",
    status: o.status ?? "UNKNOWN",
    paymentStatus: o.paymentStatus ?? "UNKNOWN",
    fulfillmentStatus: o.fulfillmentStatus ?? "UNKNOWN",
    total: totalFormatted,
    totalAmount: Number(o.priceSummary?.total?.amount ?? 0) || 0,
    currency: o.currency ?? "",
    buyerEmail: o.buyerInfo?.email ?? contact.email ?? "—",
    buyerName: `${first} ${last}`.trim() || "—",
    buyerPhone: contact.phone ?? o.buyerInfo?.phone ?? "—",
    channel: o.channelInfo?.type ?? "WEB",
    payment: {
      status: o.paymentStatus ?? "UNKNOWN",
      channel: o.channelInfo?.type ?? "—",
      paymentMethod: getPaymentMethod(o),
      paid: bs.paid,
      authorized: bs.authorized,
      refunded: bs.refunded,
      pending: bs.pending,
      pendingRefund: bs.pendingRefund,
      chargeback: bs.chargeback,
      chargebackReversal: bs.chargebackReversal,
      balance: bs.balance,
      platformFees: bs.platformFees,
      totalMinusPlatformFees: bs.totalMinusPlatformFees,
      currency: o.currency ?? "",
      totalFormatted,
      subtotalFormatted:
        o.priceSummary?.subtotal?.formattedAmount ?? o.priceSummary?.subtotal?.amount,
      shippingFormatted:
        o.priceSummary?.shipping?.formattedAmount ?? o.priceSummary?.shipping?.amount,
      taxFormatted: o.priceSummary?.tax?.formattedAmount ?? o.priceSummary?.tax?.amount,
      discountFormatted: discountAmount,
      discountNames,
      couponCode,
    },
  };
}



async function fetchPixBank(siteId: string, transactionId: string): Promise<{ bank?: string; installments?: number; feePct?: number; feeValue?: number }> {
  try {
    const res = await wixFetch(
      `/payments/api/merchant/v2/transactions/${encodeURIComponent(transactionId)}`,
      { method: "GET", siteId },
    );
    const tx = res.transaction ?? res;
    const found: string[] = [];
    const walk = (v: any, key = "") => {
      if (!v || typeof v !== "object") {
        if (typeof v === "string" && v.trim() && /(bank|banco|institution|psp|issuer)/i.test(key))
          found.push(v.trim());
        return;
      }
      for (const [k, val] of Object.entries(v)) walk(val, k);
    };
    walk(tx.paymentMethodData ?? {});
    walk(tx.payerInfo ?? {});
    const pmd = tx.paymentMethodData ?? {};
    const installments = Number(pmd.installments ?? 0) || undefined;
    const gross = Number(tx.amount?.amount ?? 0);
    const feePct = estimateProcessingRatePct(installments ?? 1);
    return {
      bank: found[0],
      installments,
      feePct,
      feeValue: gross ? (gross * feePct) / 100 : undefined,
    };
  } catch {
    return {};
  }
}

async function fetchOrderPaymentMethod(
  siteId: string,
  orderId: string,
): Promise<{ method: string; brand?: string; bank?: string; installments?: number; feePct?: number; feeValue?: number } | undefined> {
  try {
    const res = await wixFetch(`/ecom/v1/payments/orders/${encodeURIComponent(orderId)}`, {
      method: "GET",
      siteId,
    });
    const payments: any[] = res.orderTransactions?.payments ?? [];
    const names = payments
      .map((p) => {
        const r = p.regularPaymentDetails;
        if (!r) return p.giftcardPaymentDetails ? "Gift Card" : undefined;
        return (
          r.paymentMethodName?.buyerLanguageName ??
          r.paymentMethodName?.siteLanguageName ??
          r.paymentMethod
        );
      })
      .filter(Boolean)
      .map((n: string) => formatPaymentMethod(n));
    const unique = Array.from(new Set(names));
    if (!unique.length) return undefined;
    let brand = payments.find((p) => p.regularPaymentDetails?.creditCardDetails?.brand)
      ?.regularPaymentDetails?.creditCardDetails?.brand;
    if (!brand && /cart|card/i.test(unique.join(" "))) {
      const txId = payments.find((p) => p.regularPaymentDetails?.gatewayTransactionId)
        ?.regularPaymentDetails?.gatewayTransactionId;
      if (txId) {
        const details = await fetchCashierTransaction(siteId, txId);
        brand = details?.brand;
      }
    }
    let pix: { bank?: string; installments?: number; feePct?: number; feeValue?: number } = {};
    if (/pix/i.test(unique.join(" "))) {
      const txId = payments.find((p) => p.regularPaymentDetails?.gatewayTransactionId)
        ?.regularPaymentDetails?.gatewayTransactionId;
      if (txId) pix = await fetchPixBank(siteId, txId);
    }
    return { method: unique.join(" + "), brand, ...pix };
  } catch {
    return undefined;
  }
}

async function enrichPaymentMethods(siteId: string, orders: WixOrderSummary[]) {
  const queue = [...orders];
  const workers = Array.from({ length: 6 }, async () => {
    while (queue.length) {
      const o = queue.shift();
      if (!o) break;
      if (o.payment.paymentMethod && o.payment.paymentMethod !== "—") continue;
      const found = await fetchOrderPaymentMethod(siteId, o.id);
      if (found) o.payment.paymentMethod = found.method;
    }
  });
  await Promise.all(workers);
}

export const listOrders = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z.object({ siteId: z.string().min(1), limit: z.number().int().min(1).max(100).optional() }).parse(data),
  )
  .handler(async ({ data }) => {
    try {
      const res = await wixFetch("/ecom/v1/orders/search", {
        method: "POST",
        siteId: data.siteId,
        body: JSON.stringify({
          search: {
            cursorPaging: { limit: data.limit ?? 25 },
            sort: [{ fieldName: "createdDate", order: "DESC" }],
          },
        }),
      });
      const orders: WixOrderSummary[] = (res.orders ?? []).map(mapOrder);
      return { orders, error: null };
    } catch (error) {
      return { orders: [], error: toWixClientError(error) };
    }
  });

export const listOrdersRange = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z
      .object({
        siteId: z.string().min(1),
        from: z.string().optional(),
        to: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    try {
      const conditions: Record<string, any>[] = [];
      if (data.from) conditions.push({ createdDate: { $gte: data.from } });
      if (data.to) conditions.push({ createdDate: { $lte: data.to } });
      const filter: Record<string, any> =
        conditions.length === 0 ? {} : conditions.length === 1 ? conditions[0] : { $and: conditions };

      const orders: WixOrderSummary[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 20; page++) {
        const body = cursor
          ? { search: { cursorPaging: { limit: 100, cursor } } }
          : {
              search: {
                ...(Object.keys(filter).length ? { filter } : {}),
                cursorPaging: { limit: 100 },
                sort: [{ fieldName: "createdDate", order: "DESC" }],
              },
            };
        const res = await wixFetch("/ecom/v1/orders/search", {
          method: "POST",
          siteId: data.siteId,
          body: JSON.stringify(body),
        });
        const batch: WixOrderSummary[] = (res.orders ?? []).map(mapOrder);
        orders.push(...batch);
        cursor = res.metadata?.cursors?.next ?? res.pagingMetadata?.cursors?.next;
        if (!cursor || batch.length === 0) break;
      }
      await enrichPaymentMethods(data.siteId, orders);
      return { orders, error: null };
    } catch (error) {
      return { orders: [], error: toWixClientError(error) };
    }
  });

export const getOrder = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z.object({ siteId: z.string().min(1), orderId: z.string().min(1) }).parse(data),
  )
  .handler(async ({ data }) => {
    try {
      const res = await wixFetch(`/ecom/v1/orders/${encodeURIComponent(data.orderId)}`, {
        method: "GET",
        siteId: data.siteId,
      });
      const order = res.order ?? res;
      const address = getOrderAddress(order);
      return { order: { ...order, address }, error: null };
    } catch (error) {
      return { order: null, error: toWixClientError(error) };
    }
  });

export interface WixTransactionPayment {
  id: string;
  method: string;
  provider?: string;
  status: string;
  amount: string;
  offline: boolean;
  brand?: string;
  lastFour?: string;
  createdDate?: string;
  gatewayTransactionId?: string;
  chargebacksCount: number;
  giftCardId?: string;
  // Detalhes derivados da Wix Cashier / Payments (Finanças > Todos os pagamentos)
  processingFee?: string;
  processingFeeEstimated?: boolean;
  processingFeeRatePct?: number;
  serviceFee?: string;
  netAmount?: string;
  netAmountEstimated?: boolean;
  installments?: number;
  installmentAmount?: string;
  holderName?: string;
  dashboardLink?: string;
}

export interface WixTransactionRefund {
  id: string;
  createdDate?: string;
  amount: string;
  status: string;
  reason?: string;
}

export interface WixOrderPayments {
  payments: WixTransactionPayment[];
  refunds: WixTransactionRefund[];
  error?: WixClientError | null;
}

function formatMoney(amount?: number | string, currency = "BRL"): string | undefined {
  if (amount === undefined || amount === null || amount === "") return undefined;
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(n)) return undefined;
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
}

// Taxas aproximadas do Wix Payments Brasil (cartão de crédito). Não são
// publicadas em API pública; ajustáveis via env WIX_FEE_PCT_1X / _2_6X / _7_12X.
function estimateProcessingRatePct(installments: number): number {
  const one = Number(process.env.WIX_FEE_PCT_1X ?? 3.85);
  const mid = Number(process.env.WIX_FEE_PCT_2_6X ?? 3.85);
  const long = Number(process.env.WIX_FEE_PCT_7_12X ?? 4.65);
  if (!installments || installments <= 1) return one;
  if (installments <= 6) return mid;
  return long;
}

async function fetchCashierTransaction(
  siteId: string,
  transactionId: string,
): Promise<Partial<WixTransactionPayment> | null> {
  try {
    const res = await wixFetch(
      `/payments/api/merchant/v2/transactions/${encodeURIComponent(transactionId)}`,
      { method: "GET", siteId },
    );
    const tx = res.transaction ?? res;
    if (!tx || typeof tx !== "object") return null;
    const currency: string = tx.amount?.currency ?? "BRL";
    const gross: number = Number(tx.amount?.amount ?? 0);
    const pmd = tx.paymentMethodData ?? {};
    const installments = Number(pmd.installments ?? 0) || undefined;
    const installmentAmount =
      installments && gross ? formatMoney(gross / installments, currency) : undefined;
    const ratePct = estimateProcessingRatePct(installments ?? 1);
    const processingFeeValue = gross ? (gross * ratePct) / 100 : undefined;
    const netValue =
      gross && processingFeeValue !== undefined ? gross - processingFeeValue : undefined;
    return {
      brand: pmd.network ?? undefined,
      lastFour: pmd.lastFour ?? undefined,
      holderName: pmd.holderName ?? undefined,
      installments,
      installmentAmount,
      processingFee: formatMoney(processingFeeValue, currency),
      processingFeeEstimated: true,
      processingFeeRatePct: ratePct,
      netAmount: formatMoney(netValue, currency),
      netAmountEstimated: true,
      dashboardLink: tx.providerDashboardLink ?? undefined,
    };
  } catch {
    return null;
  }
}

export const getOrderPayments = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z.object({ siteId: z.string().min(1), orderId: z.string().min(1) }).parse(data),
  )
  .handler(async ({ data }): Promise<WixOrderPayments> => {
    try {
      const res = await wixFetch(
        `/ecom/v1/payments/orders/${encodeURIComponent(data.orderId)}`,
        { method: "GET", siteId: data.siteId },
      );
      const t = res.orderTransactions ?? {};
      const payments: WixTransactionPayment[] = (t.payments ?? []).map((p: any) => {
        const r = p.regularPaymentDetails;
        const g = p.giftcardPaymentDetails;
        if (r) {
          return {
            id: p.id,
            method:
              r.paymentMethodName?.buyerLanguageName ??
              r.paymentMethodName?.siteLanguageName ??
              r.paymentMethod ??
              "—",
            provider: r.paymentProvider,
            status: r.status ?? p.status ?? "UNKNOWN",
            amount: p.amount?.formattedAmount ?? p.amount?.amount ?? "—",
            offline: Boolean(r.offlinePayment),
            brand: r.creditCardDetails?.brand,
            lastFour: r.creditCardDetails?.lastFourDigits,
            createdDate: p.createdDate,
            gatewayTransactionId: r.gatewayTransactionId ?? r.providerTransactionId,
            chargebacksCount: (r.chargebacks ?? []).length,
          };
        }
        return {
          id: p.id,
          method: "Gift Card",
          status: p.status ?? "UNKNOWN",
          amount: p.amount?.formattedAmount ?? p.amount?.amount ?? "—",
          offline: false,
          createdDate: p.createdDate,
          chargebacksCount: 0,
          giftCardId: g?.giftCardPaymentId,
        };
      });

      await Promise.all(
        payments.map(async (p) => {
          if (p.offline || !p.gatewayTransactionId) return;
          const details = await fetchCashierTransaction(data.siteId, p.gatewayTransactionId);
          if (details) Object.assign(p, details);
        }),
      );

      const refunds: WixTransactionRefund[] = (t.refunds ?? []).map((r: any) => ({
        id: r.id,
        createdDate: r.createdDate,
        amount:
          r.summary?.refunded?.formattedAmount ??
          r.summary?.requestedRefund?.formattedAmount ??
          "—",
        status:
          r.summary?.pending ? "PENDING" :
          (r.transactions?.[0]?.refundStatus ?? "UNKNOWN"),
        reason: r.details?.reason,
      }));
      return { payments, refunds, error: null };
    } catch (error) {
      return { payments: [], refunds: [], error: toWixClientError(error) };
    }
  });


// ---------------------------------------------------------------------------
// Vendas & Marketing
// ---------------------------------------------------------------------------

export const PRODUCTION_SITE_ID = "01c4e7df-9055-44cb-9ab7-668e1a5e0769";

async function searchRawOrders(siteId: string, from?: string, to?: string) {
  const conditions: Record<string, any>[] = [];
  if (from) conditions.push({ createdDate: { $gte: from } });
  if (to) conditions.push({ createdDate: { $lte: to } });
  const filter =
    conditions.length === 0 ? undefined : conditions.length === 1 ? conditions[0] : { $and: conditions };
  const all: any[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page++) {
    const body = cursor
      ? { search: { cursorPaging: { limit: 100, cursor } } }
      : {
          search: {
            ...(filter ? { filter } : {}),
            cursorPaging: { limit: 100 },
            sort: [{ fieldName: "createdDate", order: "DESC" }],
          },
        };
    const res = await wixFetch("/ecom/v1/orders/search", {
      method: "POST",
      siteId,
      body: JSON.stringify(body),
    });
    const batch = res.orders ?? [];
    all.push(...batch);
    cursor = res.metadata?.cursors?.next ?? res.pagingMetadata?.cursors?.next;
    if (!cursor || batch.length === 0) break;
  }
  return all;
}

const rangeSchema = z.object({ from: z.string().optional(), to: z.string().optional() });

export interface SalesReport {
  ordersCount: number;
  paidCount: number;
  canceledCount: number;
  revenue: number;
  paidRevenue: number;
  discounts: number;
  shipping: number;
  avgTicket: number;
  itemsSold: number;
  currency: string;
  byDay: { date: string; revenue: number; orders: number; customers: { name: string; total: number }[] }[];
  topProducts: { name: string; quantity: number; revenue: number }[];
  topCustomers: { name: string; email: string; orders: number; revenue: number }[];
  byPaymentStatus: { status: string; count: number }[];
  payments: { date: string; name: string; total: number; status: string; method: string; orderId: string; brand?: string; bank?: string; installments?: number; feePct?: number; feeValue?: number }[];
}

export const getSalesReport = createServerFn({ method: "GET" })
  .inputValidator((d) => rangeSchema.parse(d))
  .handler(async ({ data }) => {
    try {
      const orders = await searchRawOrders(PRODUCTION_SITE_ID, data.from, data.to);
      const r: SalesReport = {
        ordersCount: 0, paidCount: 0, canceledCount: 0, revenue: 0, paidRevenue: 0,
        discounts: 0, shipping: 0, avgTicket: 0, itemsSold: 0, currency: "BRL",
        byDay: [], topProducts: [], topCustomers: [], byPaymentStatus: [], payments: [],
      };
      const days = new Map<string, { revenue: number; orders: number; customers: { name: string; total: number }[] }>();
      const products = new Map<string, { quantity: number; revenue: number }>();
      const customers = new Map<string, { name: string; email: string; orders: number; revenue: number }>();
      const statuses = new Map<string, number>();
      for (const o of orders) {
        r.ordersCount++;
        if (o.currency) r.currency = o.currency;
        const status = o.paymentStatus ?? "UNKNOWN";
        statuses.set(status, (statuses.get(status) ?? 0) + 1);
        const payContact = o.billingInfo?.contactDetails ?? {};
        r.payments.push({
          date: o.createdDate ?? "",
          name: `${payContact.firstName ?? ""} ${payContact.lastName ?? ""}`.trim() || o.buyerInfo?.email || "Cliente",
          total: Number(o.priceSummary?.total?.amount ?? 0) || 0,
          status: o.status === "CANCELED" ? "CANCELED" : status,
          method: getPaymentMethod(o),
          orderId: o.id ?? "",
        });
        if (o.status === "CANCELED") { r.canceledCount++; continue; }
        const total = Number(o.priceSummary?.total?.amount ?? 0) || 0;
        r.revenue += total;
        if (status === "PAID") { r.paidCount++; r.paidRevenue += total; }
        r.discounts += Number(o.priceSummary?.discount?.amount ?? 0) || 0;
        r.shipping += Number(o.priceSummary?.shipping?.amount ?? 0) || 0;
        const day = (o.createdDate ?? "").slice(0, 10);
        const d = days.get(day) ?? { revenue: 0, orders: 0, customers: [] };
        d.revenue += total; d.orders++;
        const bc = o.billingInfo?.contactDetails ?? {};
        d.customers.push({ name: `${bc.firstName ?? ""} ${bc.lastName ?? ""}`.trim() || o.buyerInfo?.email || "Cliente", total });
        days.set(day, d);
        for (const li of o.lineItems ?? []) {
          const name = li.productName?.translated ?? li.productName?.original ?? "Produto";
          const qty = Number(li.quantity ?? 0) || 0;
          const p = products.get(name) ?? { quantity: 0, revenue: 0 };
          p.quantity += qty;
          p.revenue += Number(li.totalPriceAfterTax?.amount ?? li.price?.amount ?? 0) * (li.totalPriceAfterTax ? 1 : qty);
          products.set(name, p);
          r.itemsSold += qty;
        }
        const c = o.billingInfo?.contactDetails ?? {};
        const email = o.buyerInfo?.email ?? "—";
        const cu = customers.get(email) ?? {
          name: `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "—", email, orders: 0, revenue: 0,
        };
        cu.orders++; cu.revenue += total; customers.set(email, cu);
      }
      const valid = r.ordersCount - r.canceledCount;
      r.avgTicket = valid > 0 ? r.revenue / valid : 0;
      r.byDay = [...days.entries()].map(([date, v]) => ({ date, ...v })).sort((a, b) => a.date.localeCompare(b.date));
      r.topProducts = [...products.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.revenue - a.revenue).slice(0, 10);
      r.topCustomers = [...customers.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10);
      r.byPaymentStatus = [...statuses.entries()].map(([status, count]) => ({ status, count }));
      r.payments.sort((a, b) => b.date.localeCompare(a.date));
      const missing = r.payments.filter(
        (p) => p.orderId && (!p.method || p.method === "—" || /cart|card|pix/i.test(p.method)),
      );
      for (let i = 0; i < missing.length; i += 10) {
        await Promise.all(
          missing.slice(i, i + 10).map(async (p) => {
            const found = await fetchOrderPaymentMethod(PRODUCTION_SITE_ID, p.orderId);
            if (found?.method) p.method = found.method;
            p.brand = found?.brand;
            p.bank = found?.bank;
            p.installments = found?.installments;
            p.feePct = found?.feePct;
            p.feeValue = found?.feeValue;
          }),
        );
      }
      return { report: r, error: null };
    } catch (error) {
      return { report: null, error: toWixClientError(error) };
    }
  });

export interface MarketingCoupon {
  id: string;
  name: string;
  code: string;
  active: boolean;
  expired: boolean;
  discount: string;
  startTime?: string;
  expirationTime?: string;
  usageLimit?: number;
  timesUsed: number;
  revenue: number;
  discountGiven: number;
}

export interface MarketingData {
  coupons: MarketingCoupon[];
  couponsError: WixClientError | null;
  ordersWithDiscount: number;
  ordersCount: number;
  totalDiscount: number;
  revenueWithDiscount: number;
  newCustomers: number;
  returningCustomers: number;
  channels: { channel: string; count: number }[];
}

export const getMarketingData = createServerFn({ method: "GET" })
  .inputValidator((d) => rangeSchema.parse(d))
  .handler(async ({ data }) => {
    try {
      const orders = await searchRawOrders(PRODUCTION_SITE_ID, data.from, data.to);
      let coupons: MarketingCoupon[] = [];
      let couponsError: WixClientError | null = null;
      try {
        const res = await wixFetch("/stores/v2/coupons/query", {
          method: "POST",
          siteId: PRODUCTION_SITE_ID,
          body: JSON.stringify({ query: { paging: { limit: 100 } } }),
        });
        coupons = (res.coupons ?? []).map((c: any) => {
          const s = c.specification ?? {};
          const discount = s.percentOffRate != null ? `${s.percentOffRate}%`
            : s.moneyOffAmount != null ? `R$ ${Number(s.moneyOffAmount).toFixed(2)}`
            : s.fixedPriceAmount != null ? `Preço fixo R$ ${s.fixedPriceAmount}`
            : s.freeShipping ? "Frete grátis"
            : s.buyXGetY ? `Leve ${s.buyXGetY.x} pague ${s.buyXGetY.x - s.buyXGetY.y}` : "—";
          return {
            id: c.id, name: s.name ?? c.name ?? "—", code: s.code ?? "—",
            active: s.active ?? true, expired: !!c.expired, discount,
            startTime: s.startTime, expirationTime: s.expirationTime,
            usageLimit: s.usageLimit, timesUsed: Number(c.numberOfUsages ?? 0),
            revenue: 0, discountGiven: 0,
          };
        });
      } catch (e) {
        couponsError = toWixClientError(e);
      }
      const byCode = new Map(coupons.map((c) => [c.code.toLowerCase(), c]));
      const emails = new Map<string, number>();
      const channels = new Map<string, number>();
      let ordersWithDiscount = 0, totalDiscount = 0, revenueWithDiscount = 0;
      for (const o of orders) {
        if (o.status === "CANCELED") continue;
        const total = Number(o.priceSummary?.total?.amount ?? 0) || 0;
        const disc = Number(o.priceSummary?.discount?.amount ?? 0) || 0;
        if (disc > 0 || (o.appliedDiscounts ?? []).length) {
          ordersWithDiscount++; totalDiscount += disc; revenueWithDiscount += total;
        }
        for (const d of o.appliedDiscounts ?? []) {
          const code = d.coupon?.code?.toLowerCase();
          if (!code) continue;
          let c = byCode.get(code);
          if (!c) {
            c = { id: code, name: d.coupon?.name ?? code, code: d.coupon.code, active: false, expired: false,
              discount: "—", timesUsed: 0, revenue: 0, discountGiven: 0 };
            byCode.set(code, c); coupons.push(c);
          }
          c.revenue += total;
          c.discountGiven += Number(d.coupon?.amount?.amount ?? 0) || 0;
        }
        const email = o.buyerInfo?.email;
        if (email) emails.set(email, (emails.get(email) ?? 0) + 1);
        const ch = o.channelInfo?.type ?? "WEB";
        channels.set(ch, (channels.get(ch) ?? 0) + 1);
      }
      const result: MarketingData = {
        coupons: coupons.sort((a, b) => b.revenue - a.revenue || b.timesUsed - a.timesUsed),
        couponsError,
        ordersWithDiscount,
        ordersCount: orders.length,
        totalDiscount,
        revenueWithDiscount,
        newCustomers: [...emails.values()].filter((n) => n === 1).length,
        returningCustomers: [...emails.values()].filter((n) => n > 1).length,
        channels: [...channels.entries()].map(([channel, count]) => ({ channel, count })),
      };
      return { data: result, error: null };
    } catch (error) {
      return { data: null, error: toWixClientError(error) };
    }
  });

// ---------------------------------------------------------------------------
// Análises
// ---------------------------------------------------------------------------

export interface AnalyticsStats {
  ordersCount: number;
  canceledCount: number;
  paidCount: number;
  revenue: number;
  paidRevenue: number;
  discounts: number;
  shipping: number;
  avgTicket: number;
  itemsSold: number;
  newCustomers: number;
  returningCustomers: number;
  ordersWithDiscount: number;
  totalDiscount: number;
  avgItemsPerOrder: number;
  paymentMethods: { method: string; count: number; revenue: number }[];
  channels: { channel: string; count: number; revenue: number }[];
  byDay: { date: string; revenue: number; orders: number; customers: { name: string; total: number }[] }[];
}

function summarizeAnalytics(orders: any[]): AnalyticsStats {
  const s: AnalyticsStats = {
    ordersCount: 0, canceledCount: 0, paidCount: 0, revenue: 0, paidRevenue: 0,
    discounts: 0, shipping: 0, avgTicket: 0, itemsSold: 0,
    newCustomers: 0, returningCustomers: 0, ordersWithDiscount: 0, totalDiscount: 0,
    avgItemsPerOrder: 0, paymentMethods: [], channels: [], byDay: [],
  };
  const methods = new Map<string, { count: number; revenue: number }>();
  const channels = new Map<string, { count: number; revenue: number }>();
  const days = new Map<string, { revenue: number; orders: number; customers: { name: string; total: number }[] }>();
  const emails = new Map<string, number>();
  for (const o of orders) {
    s.ordersCount++;
    if (o.status === "CANCELED") { s.canceledCount++; continue; }
    const total = Number(o.priceSummary?.total?.amount ?? 0) || 0;
    const disc = Number(o.priceSummary?.discount?.amount ?? 0) || 0;
    s.revenue += total;
    s.discounts += disc;
    s.shipping += Number(o.priceSummary?.shipping?.amount ?? 0) || 0;
    if (o.paymentStatus === "PAID") { s.paidCount++; s.paidRevenue += total; }
    if (disc > 0 || (o.appliedDiscounts ?? []).length) { s.ordersWithDiscount++; s.totalDiscount += disc; }
    const day = (o.createdDate ?? "").slice(0, 10);
    const dv = days.get(day) ?? { revenue: 0, orders: 0, customers: [] };
    dv.revenue += total; dv.orders++; days.set(day, dv);
    for (const li of o.lineItems ?? []) s.itemsSold += Number(li.quantity ?? 0) || 0;
    const m = getPaymentMethod(o);
    const mv = methods.get(m) ?? { count: 0, revenue: 0 };
    mv.count++; mv.revenue += total; methods.set(m, mv);
    const ch = o.channelInfo?.type ?? "WEB";
    const cv = channels.get(ch) ?? { count: 0, revenue: 0 };
    cv.count++; cv.revenue += total; channels.set(ch, cv);
    const email = o.buyerInfo?.email;
    if (email) emails.set(email, (emails.get(email) ?? 0) + 1);
  }
  const valid = s.ordersCount - s.canceledCount;
  s.avgTicket = valid > 0 ? s.revenue / valid : 0;
  s.avgItemsPerOrder = valid > 0 ? s.itemsSold / valid : 0;
  s.paymentMethods = [...methods.entries()].map(([method, v]) => ({ method, ...v })).sort((a, b) => b.revenue - a.revenue);
  s.channels = [...channels.entries()].map(([channel, v]) => ({ channel, ...v })).sort((a, b) => b.revenue - a.revenue);
  s.byDay = [...days.entries()].map(([date, v]) => ({ date, ...v })).sort((a, b) => a.date.localeCompare(b.date));
  s.newCustomers = [...emails.values()].filter((n) => n === 1).length;
  s.returningCustomers = [...emails.values()].filter((n) => n > 1).length;
  return s;
}

export interface AnalyticsTodayOrder {
  id: string;
  number: string;
  time: string;
  customer: string;
  total: number;
  paymentStatus: string;
  paymentMethod: string;
}

export interface AnalyticsData {
  current: AnalyticsStats;
  previous: AnalyticsStats | null;
  todayOrders: AnalyticsTodayOrder[];
}

export const getAnalyticsData = createServerFn({ method: "GET" })
  .inputValidator((d) => rangeSchema.parse(d))
  .handler(async ({ data }) => {
    try {
      const raw = await searchRawOrders(PRODUCTION_SITE_ID, data.from, data.to);
      const mapped = raw.map(mapOrder);
      await enrichPaymentMethods(PRODUCTION_SITE_ID, mapped);
      mapped.forEach((m, i) => {
        if (m.payment.paymentMethod && m.payment.paymentMethod !== "—") {
          raw[i].paymentInfo = { ...(raw[i].paymentInfo ?? {}), paymentMethod: m.payment.paymentMethod };
        }
      });
      const current = summarizeAnalytics(raw);
      let previous: AnalyticsStats | null = null;
      if (data.from) {
        const fromMs = new Date(data.from).getTime();
        const toMs = data.to ? new Date(data.to).getTime() : Date.now();
        const span = Math.max(86_400_000, toMs - fromMs);
        previous = summarizeAnalytics(
          await searchRawOrders(
            PRODUCTION_SITE_ID,
            new Date(fromMs - span).toISOString(),
            new Date(fromMs - 1).toISOString(),
          ),
        );
      }
      // Janela de "hoje" no fuso de São Paulo (UTC-3): 00:00 BRT = 03:00 UTC
      const now = new Date();
      const dayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + 3 * 3_600_000;
      const todaySummaries = (await searchRawOrders(
        PRODUCTION_SITE_ID,
        new Date(dayStart).toISOString(),
        new Date(dayStart + 86_400_000 - 1).toISOString(),
      )).slice(0, 30).map(mapOrder);
      await enrichPaymentMethods(PRODUCTION_SITE_ID, todaySummaries);
      const todayOrders: AnalyticsTodayOrder[] = todaySummaries.map((m) => ({
        id: m.id,
        number: m.number,
        time: m.createdDate,
        customer: m.buyerName,
        total: m.totalAmount,
        paymentStatus: m.paymentStatus,
        paymentMethod: m.payment.paymentMethod ?? "—",
      }));
      const result: AnalyticsData = { current, previous, todayOrders };
      return { data: result, error: null };
    } catch (error) {
      return { data: null, error: toWixClientError(error) };
    }
  });

// ---------------------------------------------------------------------------
// Clientes e Leads / Inbox
// ---------------------------------------------------------------------------

export interface WixContactRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  labels: string[];
  createdDate?: string;
  lastActivity?: string;
  isCustomer: boolean;
}

export const listContacts = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ search: z.string().optional() }).parse(d))
  .handler(async ({ data }) => {
    try {
      const all: any[] = [];
      for (let offset = 0; offset < 1000; offset += 100) {
        const res = await wixFetch("/contacts/v4/contacts/query", {
          method: "POST",
          siteId: PRODUCTION_SITE_ID,
          body: JSON.stringify({
            ...(data.search ? { search: data.search } : {}),
            query: { paging: { limit: 100, offset }, sort: [{ fieldName: "createdDate", order: "DESC" }] },
          }),
        });
        const batch = res.contacts ?? [];
        all.push(...batch);
        if (batch.length < 100) break;
      }
      const contacts: WixContactRow[] = all.map((c) => {
        const info = c.info ?? {};
        const labels: string[] = info.labelKeys?.items ?? [];
        return {
          id: c.id,
          name: `${info.name?.first ?? ""} ${info.name?.last ?? ""}`.trim() || "—",
          email: c.primaryInfo?.email ?? info.emails?.items?.[0]?.email ?? "—",
          phone: c.primaryInfo?.phone ?? info.phones?.items?.[0]?.phone ?? "—",
          labels,
          createdDate: c.createdDate,
          lastActivity: c.lastActivity?.activityDate,
          isCustomer: labels.some((l) => /customer|cliente/i.test(l)) || c.source?.sourceType === "WIX_STORES",
        };
      });
      return { contacts, error: null };
    } catch (error) {
      return { contacts: [] as WixContactRow[], error: toWixClientError(error) };
    }
  });

export interface WixConversation {
  id: string;
  participant: string;
  lastMessage: string;
  lastDate?: string;
  unread: boolean;
}

export const listConversations = createServerFn({ method: "GET" }).handler(async () => {
  try {
    // Wix has no "list conversations" endpoint: resolve one conversation per recent contact.
    const cres = await wixFetch("/contacts/v4/contacts/query", {
      method: "POST",
      siteId: PRODUCTION_SITE_ID,
      body: JSON.stringify({
        query: { paging: { limit: 60 }, sort: [{ fieldName: "lastActivity.activityDate", order: "DESC" }] },
      }),
    });
    const contacts: any[] = cres.contacts ?? [];
    const out: (WixConversation | null)[] = new Array(contacts.length).fill(null);
    let next = 0;
    const worker = async () => {
      while (next < contacts.length) {
        const i = next++;
        const ct = contacts[i];
        try {
          const conv = await wixFetch("/inbox/v2/conversations", {
            method: "POST",
            siteId: PRODUCTION_SITE_ID,
            body: JSON.stringify({ participantId: { contactId: ct.id } }),
          });
          const c = conv.conversation;
          if (!c?.id) continue;
          const m = await wixFetch(
            `/inbox/v2/messages?conversationId=${encodeURIComponent(c.id)}&paging.limit=1&visibility=BUSINESS`,
            { siteId: PRODUCTION_SITE_ID },
          );
          const last = m.messages?.[0];
          if (!last) continue;
          const name =
            c.participantDisplayData?.name ||
            `${ct.info?.name?.first ?? ""} ${ct.info?.name?.last ?? ""}`.trim() ||
            ct.primaryInfo?.email ||
            "Visitante";
          out[i] = {
            id: c.id,
            participant: name,
            lastMessage: messageText(last),
            lastDate: last.createdDate,
            unread: false,
          };
        } catch {
          /* skip contact */
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    const conversations = out
      .filter((x): x is WixConversation => !!x)
      .sort((x, y) => (y.lastDate ?? "").localeCompare(x.lastDate ?? ""));
    return { conversations, error: null };
  } catch (error) {
    return { conversations: [] as WixConversation[], error: toWixClientError(error) };
  }
});

function messageText(m: any): string {
  const c = m?.content ?? {};
  const basic = (c.basic?.items ?? []).map((i: any) => i.text).filter(Boolean).join("\n");
  const tpl = c.template ? [c.template.title, ...(c.template.textLines ?? [])].filter(Boolean).join(" — ") : "";
  return basic || c.minimal?.text || tpl || c.previewText || "";
}

export interface WixMessage {
  id: string;
  fromBusiness: boolean;
  text: string;
  date?: string;
}

export const listMessages = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ conversationId: z.string().min(1) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const res = await wixFetch(
        `/inbox/v2/messages?conversationId=${encodeURIComponent(data.conversationId)}&paging.limit=100&visibility=BUSINESS`,
        { siteId: PRODUCTION_SITE_ID },
      );
      const messages: WixMessage[] = (res.messages ?? []).map((m: any) => ({
        id: m.id,
        fromBusiness: m.direction === "BUSINESS_TO_PARTICIPANT",
        text: messageText(m),
        date: m.createdDate,
      }));
      messages.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
      return { messages, error: null };
    } catch (error) {
      return { messages: [] as WixMessage[], error: toWixClientError(error) };
    }
  });

export const sendMessage = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ conversationId: z.string().min(1), text: z.string().min(1).max(2000) }).parse(d))
  .handler(async ({ data }) => {
    try {
      await wixFetch("/inbox/v2/messages", {
        method: "POST",
        siteId: PRODUCTION_SITE_ID,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: data.conversationId,
          message: {
            direction: "BUSINESS_TO_PARTICIPANT",
            visibility: "BUSINESS_AND_PARTICIPANT",
            content: { previewText: data.text, basic: { items: [{ text: data.text }] } },
          },
          sendAs: "BUSINESS",
        }),
      });
      return { ok: true, error: null };
    } catch (error) {
      return { ok: false, error: toWixClientError(error) };
    }
  });

const TRAFFIC_TYPES = ["TOTAL_SESSIONS", "TOTAL_UNIQUE_VISITORS", "TOTAL_ORDERS", "TOTAL_SALES", "CLICKS_TO_CONTACT", "TOTAL_FORMS_SUBMITTED"] as const;
export type TrafficTotals = Record<(typeof TRAFFIC_TYPES)[number], number>;

async function fetchTraffic(start: Date, end: Date): Promise<{ totals: TrafficTotals; sessionsByDay: { date: string; value: number }[] }> {
  const q = new URLSearchParams();
  for (const m of TRAFFIC_TYPES) q.append("measurementTypes", m);
  const ymd = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
  q.set("dateRange.startDate", ymd(start));
  q.set("dateRange.endDate", ymd(end));
  q.set("timeZone", "America/Sao_Paulo");
  const data = await wixFetch(`/analytics/v2/site-analytics/data?${q}`, { siteId: PRODUCTION_SITE_ID });
  const totals = Object.fromEntries(TRAFFIC_TYPES.map((t) => [t, 0])) as TrafficTotals;
  let sessionsByDay: { date: string; value: number }[] = [];
  for (const row of data.data ?? []) {
    if (row.type in totals) totals[row.type as keyof TrafficTotals] = Number(row.total ?? 0);
    if (row.type === "TOTAL_SESSIONS") sessionsByDay = (row.values ?? []).map((v: any) => ({ date: v.date, value: Number(v.value ?? 0) }));
  }
  return { totals, sessionsByDay };
}

export const getTrafficData = createServerFn({ method: "GET" })
  .inputValidator((d) => rangeSchema.parse(d))
  .handler(async ({ data }) => {
    try {
      const end = data.to ? new Date(data.to) : new Date();
      const start = data.from ? new Date(data.from) : new Date(end.getTime() - 29 * 86400_000);
      const span = end.getTime() - start.getTime();
      const prevEnd = new Date(start.getTime() - 1);
      const prevStart = new Date(prevEnd.getTime() - span);
      const [current, previous] = await Promise.all([
        fetchTraffic(start, end),
        fetchTraffic(prevStart, prevEnd).catch(() => null),
      ]);
      return {
        data: { current, previous: previous?.totals ?? null, range: { start: start.toISOString(), end: end.toISOString(), prevStart: prevStart.toISOString(), prevEnd: prevEnd.toISOString() } },
        error: null,
      };
    } catch (e) {
      const err = e as WixApiError;
      return { data: null, error: { message: "Não foi possível ler o tráfego do Wix", detail: String(err?.message ?? e) } };
    }
  });
