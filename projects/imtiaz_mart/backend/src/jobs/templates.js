import { env } from "../config/env.js";
import { orderNumber } from "../modules/orders/order.model.js";

// Email bodies. Every value that came from a user (names, address) is HTML-escaped:
// a first name like "<img src=x onerror=...>" must show up as text, not run in the inbox.

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);

// Two decimals on money documents (emails, invoices): the exact amount, never rounded away
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
export const formatMoney = (cents) => money.format(cents / 100);

const layout = (title, body) => `<!doctype html>
<html><body style="margin:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:8px">
<tr><td style="padding:24px 32px;border-bottom:1px solid #e7e5e4;font-size:20px;font-weight:bold">Scale Cart</td></tr>
<tr><td style="padding:24px 32px">
<h1 style="font-size:22px;margin:0 0 16px">${escapeHtml(title)}</h1>
${body}
</td></tr>
<tr><td style="padding:16px 32px;border-top:1px solid #e7e5e4;font-size:12px;color:#78716c">
Questions? Reply to this email or use the chat on our site.</td></tr>
</table></td></tr></table></body></html>`;

/** @returns {{subject: string, html: string, text: string}} */
export function orderConfirmationEmail(order, user) {
  const number = orderNumber(order._id);
  const trackUrl = `${env.APP_URL}/pages/track-order?order=${number}`;
  const s = order.shipping;

  const rows = order.items
    .map(
      (l) => `<tr>
<td style="padding:8px 0;border-bottom:1px solid #f5f5f4">${escapeHtml(l.name)}<br><span style="color:#78716c;font-size:13px">Size ${escapeHtml(l.size)} &middot; Qty ${l.qty}</span></td>
<td style="padding:8px 0;border-bottom:1px solid #f5f5f4;text-align:right">${formatMoney(l.lineTotalCents)}</td></tr>`,
    )
    .join("");

  const html = layout(
    `Thanks for your order, ${user.firstName}!`,
    `<p style="margin:0 0 16px">We received order <strong>${number}</strong>. We'll email you again when it ships.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${rows}
<tr><td style="padding:8px 0">Subtotal</td><td style="text-align:right">${formatMoney(order.subtotalCents)}</td></tr>
<tr><td style="padding:4px 0">Shipping (${escapeHtml(s.method)})</td><td style="text-align:right">${order.shippingCents ? formatMoney(order.shippingCents) : "Free"}</td></tr>
<tr><td style="padding:8px 0;font-weight:bold">Total</td><td style="text-align:right;font-weight:bold">${formatMoney(order.totalCents)}</td></tr>
</table>
<p style="margin:16px 0 4px;font-weight:bold">Shipping to</p>
<p style="margin:0;font-size:14px;line-height:1.5">${escapeHtml(s.firstName)} ${escapeHtml(s.lastName)}<br>${escapeHtml(s.line1)}<br>${escapeHtml(s.city)} ${escapeHtml(s.postalCode)}<br>${escapeHtml(s.country)}</p>
<p style="margin:16px 0;font-size:14px">Payment: cash on delivery. Your invoice is on your account page.</p>
<p style="margin:24px 0 0"><a href="${trackUrl}" style="background:#1c1917;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">Track your order</a></p>`,
  );

  // Plain-text version: some inboxes show only this, and spam filters like having both
  const text = [
    `Thanks for your order, ${user.firstName}!`,
    `Order ${number}`,
    "",
    ...order.items.map((l) => `${l.qty} x ${l.name} (size ${l.size})  ${formatMoney(l.lineTotalCents)}`),
    "",
    `Subtotal: ${formatMoney(order.subtotalCents)}`,
    `Shipping: ${order.shippingCents ? formatMoney(order.shippingCents) : "Free"}`,
    `Total: ${formatMoney(order.totalCents)}`,
    "",
    `Shipping to: ${s.firstName} ${s.lastName}, ${s.line1}, ${s.city} ${s.postalCode}, ${s.country}`,
    "Payment: cash on delivery.",
    `Track your order: ${trackUrl}`,
  ].join("\n");

  return { subject: `Order ${number} confirmed`, html, text };
}

export function welcomeEmail(user) {
  const html = layout(
    `Welcome to Scale Cart, ${user.firstName}!`,
    `<p style="margin:0 0 16px">Your account <strong>${escapeHtml(user.username)}</strong> is ready.
You can now check out faster, see your orders, and track deliveries.</p>
<p style="margin:24px 0 0"><a href="${env.APP_URL}" style="background:#1c1917;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">Start shopping</a></p>`,
  );
  const text = `Welcome to Scale Cart, ${user.firstName}!\n\nYour account ${user.username} is ready.\nStart shopping: ${env.APP_URL}`;
  return { subject: "Welcome to Scale Cart", html, text };
}
