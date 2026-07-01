import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/wix";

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
    throw new Error(`${message}`);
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
  return { sites };
});

export interface WixMoney {
  amount: string;
  formattedAmount: string;
}

export interface WixPaymentInfo {
  status: string;
  channel: string;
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
  currency: string;
  buyerEmail: string;
  buyerName: string;
  payment: WixPaymentInfo;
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
    currency: o.currency ?? "",
    buyerEmail: o.buyerInfo?.email ?? contact.email ?? "—",
    buyerName: `${first} ${last}`.trim() || "—",
    payment: {
      status: o.paymentStatus ?? "UNKNOWN",
      channel: o.channelInfo?.type ?? "—",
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



export const listOrders = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z.object({ siteId: z.string().min(1), limit: z.number().int().min(1).max(100).optional() }).parse(data),
  )
  .handler(async ({ data }) => {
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
    return { orders };
  });

export const getOrder = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z.object({ siteId: z.string().min(1), orderId: z.string().min(1) }).parse(data),
  )
  .handler(async ({ data }) => {
    const res = await wixFetch(`/ecom/v1/orders/${encodeURIComponent(data.orderId)}`, {
      method: "GET",
      siteId: data.siteId,
    });
    return { order: res.order ?? res };
  });
