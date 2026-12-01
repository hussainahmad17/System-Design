import assert from "node:assert/strict";
import { test } from "node:test";

// The modules read config at import time; give them a harmless test config (no DB, no Redis, no API key)
Object.assign(process.env, {
  MONGODB_URI: "mongodb://127.0.0.1:1/unused",
  JWT_ACCESS_SECRET: "a".repeat(40),
  JWT_REFRESH_SECRET: "b".repeat(40),
  INVOICE_DIR: "storage/test-invoices",
});
const { escapeHtml, orderConfirmationEmail, welcomeEmail } = await import("../src/jobs/templates.js");
const { isRetryable } = await import("../src/jobs/mailer.js");
const { renderInvoicePdf } = await import("../src/jobs/invoicePdf.js");
const { invoiceFileFor, resolveInvoicePath } = await import("../src/lib/invoiceStore.js");

const order = {
  _id: "6650aa11bb22cc33dd44ee55",
  createdAt: new Date("2026-11-30T10:00:00Z"),
  items: [
    { name: "Ashford Leather Jacket", size: "M", qty: 1, unitPriceCents: 450_00, lineTotalCents: 450_00 },
    { name: "Field Watch", size: "One size", qty: 2, unitPriceCents: 25_50, lineTotalCents: 51_00 },
  ],
  subtotalCents: 501_00,
  shippingCents: 0,
  totalCents: 501_00,
  shipping: { method: "standard", firstName: "<b>Ali</b>", lastName: "Khan", line1: "12 Mall Road", city: "Lahore", postalCode: "54000", country: "Pakistan", phone: "+92 300 1234567" },
};

test("user text is HTML-escaped in emails", () => {
  assert.equal(escapeHtml(`<img src=x onerror="alert(1)">`), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  const mail = orderConfirmationEmail(order, { firstName: "<script>x</script>" });
  assert.ok(!mail.html.includes("<script>"));
  assert.ok(!mail.html.includes("<b>Ali</b>"));
  assert.ok(mail.html.includes("&lt;b&gt;Ali&lt;/b&gt;"));
});

test("order email has the number, exact totals and a track link", () => {
  const mail = orderConfirmationEmail(order, { firstName: "Ali" });
  assert.equal(mail.subject, "Order SC-DD44EE55 confirmed");
  assert.ok(mail.text.includes("Total: $501.00"));
  assert.ok(mail.text.includes("2 x Field Watch (size One size)  $51.00"));
  assert.ok(mail.html.includes("/pages/track-order?order=SC-DD44EE55"));
});

test("welcome email names the account", () => {
  const mail = welcomeEmail({ firstName: "Ali", username: "ali_k" });
  assert.ok(mail.html.includes("ali_k") && mail.text.includes("ali_k"));
});

test("Resend errors: temporary ones retry, permanent ones don't", () => {
  assert.equal(isRetryable({ name: "rate_limit_exceeded", statusCode: 429 }), true);
  assert.equal(isRetryable({ name: "internal_server_error", statusCode: 500 }), true);
  assert.equal(isRetryable({ name: "application_error", statusCode: null }), true); // network failure
  assert.equal(isRetryable({ name: "validation_error", statusCode: 422 }), false);
  assert.equal(isRetryable({ name: "invalid_api_key", statusCode: 403 }), false);
});

test("invoice PDF renders, even with many lines (page break)", async () => {
  const pdf = await renderInvoicePdf(order);
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");

  const many = { ...order, items: Array.from({ length: 60 }, () => order.items[0]) };
  const big = await renderInvoicePdf(many);
  const pages = (big.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length;
  assert.ok(pages >= 2, `expected a page break, got ${pages} page(s)`);
});

test("invoice files go in a month folder and can't escape the invoice folder", () => {
  assert.equal(invoiceFileFor(order), "2026-11/6650aa11bb22cc33dd44ee55.pdf");
  assert.ok(resolveInvoicePath("2026-11/x.pdf").endsWith("x.pdf"));
  assert.throws(() => resolveInvoicePath("../../.env"), /outside storage/);
});
