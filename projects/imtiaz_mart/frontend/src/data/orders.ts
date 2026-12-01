import { authed } from "../auth/api";

export type ShippingMethod = "standard" | "express";

export interface PlaceOrderInput {
  items: { productId: string; size: string; qty: number }[]; // no prices: the server decides them
  shippingMethod: ShippingMethod;
  address: { firstName: string; lastName: string; line1: string; city: string; postalCode: string; country: string; phone: string };
}

export type OrderStatus = "placed" | "shipped" | "delivered" | "cancelled";

export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  createdAt: string;
  items: { productId: string; name: string; colour?: string; size: string; qty: number; unitPriceCents: number; lineTotalCents: number }[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  shipping: { method: ShippingMethod; city: string; country: string };
  invoiceReady?: boolean; // the background worker made the PDF (usually seconds after the order)
}

/**
 * Downloads the order's invoice PDF. A plain <a href> can't send the login token,
 * so we fetch the file with the token, then hand it to the browser as a download.
 */
export async function downloadInvoice(number: string) {
  const pdf = await authed<Blob>(`/orders/${encodeURIComponent(number)}/invoice`, { as: "blob", timeoutMs: 20_000 });
  const url = URL.createObjectURL(pdf);
  const a = document.createElement("a");
  a.href = url;
  a.download = `invoice-${number}.pdf`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // free the memory once the browser has the file
}

/** The signed-in user's 10 newest orders. */
export const fetchMyOrders = (signal?: AbortSignal) => authed<{ orders: Order[] }>("/orders", { signal });

/** One of the signed-in user's orders, by number (e.g. SC-32833A06). 404 if it isn't theirs. */
export const fetchMyOrder = (number: string, signal?: AbortSignal) =>
  authed<{ order: Order }>(`/orders/${encodeURIComponent(number)}`, { signal });

export const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Order placed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** "SC-32833a06", "sc32833A06" and " SC-32833A06 " all become "SC-32833A06"; anything else is null. */
export function normalizeOrderNumber(raw: string): string | null {
  const s = raw.trim().toUpperCase();
  if (!/^SC-?[0-9A-F]{8}$/.test(s)) return null;
  return s.startsWith("SC-") ? s : `SC-${s.slice(2)}`;
}

export const formatOrderDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/**
 * The idempotency key is made ONCE per checkout and reused on every retry of that checkout.
 * If the first request reached the server but the reply was lost, the retry gets the same order
 * back instead of charging twice.
 */
export const placeOrder = (input: PlaceOrderInput, idempotencyKey: string) =>
  authed<{ order: Order }>("/orders", { method: "POST", body: input, headers: { "Idempotency-Key": idempotencyKey } });
