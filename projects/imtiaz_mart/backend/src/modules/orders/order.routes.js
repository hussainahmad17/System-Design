import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../../lib/httpError.js";
import { limiter } from "../../lib/rateLimit.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { resolveInvoicePath } from "../../lib/invoiceStore.js";
import { getInvoiceFileForUser, getOrderForUser, listOrdersForUser, placeOrder } from "./order.service.js";

// The client sends only WHAT it wants (product, size, qty). Never prices or totals:
// those come from the database inside the transaction.
const placeOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product id"),
        size: z.string().trim().min(1).max(20),
        qty: z.number().int().min(1).max(10),
      }),
    )
    .min(1, "Your cart is empty")
    .max(20, "Too many different items in one order"),
  shippingMethod: z.enum(["standard", "express"]),
  address: z.object({
    firstName: z.string().trim().min(1, "Required").max(50),
    lastName: z.string().trim().min(1, "Required").max(50),
    line1: z.string().trim().min(3, "Enter your street address").max(120),
    city: z.string().trim().min(2, "Required").max(60),
    postalCode: z.string().trim().regex(/^[0-9A-Za-z \-]{3,10}$/, "Enter a valid postal code"),
    country: z.enum(["Pakistan", "United Arab Emirates", "United Kingdom", "United States"]),
    phone: z.string().trim().regex(/^\+?[0-9 ()\-]{7,20}$/, "Enter a valid phone number"),
  }),
});

const idempotencyKeySchema = z.uuid();

const orderLimit = limiter("orders", 20, 15 * 60 * 1000, "Too many order attempts. Try again in a few minutes.");

export const orderRouter = Router();

// POST /api/v1/orders   header: Idempotency-Key: <uuid made once per checkout>
orderRouter.post("/", orderLimit, requireAuth, async (req, res) => {
  const key = idempotencyKeySchema.safeParse(req.get("idempotency-key"));
  if (!key.success) throw new HttpError(400, "IDEMPOTENCY_KEY_REQUIRED", "Missing or invalid Idempotency-Key header");
  const input = placeOrderSchema.parse(req.body);

  const { order, replayed } = await placeOrder({ userId: req.auth.userId, idempotencyKey: key.data, ...input });
  // 201 = created now; 200 = this key already made this order (safe retry)
  res.status(replayed ? 200 : 201).json({ order });
});

// ---------- Reading orders (account page, track order page) ----------
// Same service functions the support chat uses. Both are scoped to the signed-in user,
// so a customer can never read someone else's order, even with a valid order number.
const readLimit = limiter("order-reads", 120, 15 * 60 * 1000, "Too many requests. Try again in a few minutes.");
const orderNumberSchema = z.string().trim().toUpperCase().regex(/^SC-[0-9A-F]{8}$/, "Order numbers look like SC-32833A06");

// GET /api/v1/orders   the user's 10 newest orders (bounded: uses the user_recent index, never a full scan)
orderRouter.get("/", readLimit, requireAuth, async (req, res) => {
  const orders = await listOrdersForUser(req.auth.userId, 10);
  res.json({ orders });
});

// GET /api/v1/orders/SC-32833A06
orderRouter.get("/:number", readLimit, requireAuth, async (req, res) => {
  const number = orderNumberSchema.parse(req.params.number);
  const order = await getOrderForUser(req.auth.userId, number);
  // Same 404 for "does not exist" and "belongs to someone else": never confirm other people's orders
  if (!order) throw new HttpError(404, "ORDER_NOT_FOUND", `We couldn't find order ${number} on your account.`);
  res.json({ order });
});

// GET /api/v1/orders/SC-32833A06/invoice   the PDF the background worker made for this order
orderRouter.get("/:number/invoice", readLimit, requireAuth, async (req, res) => {
  const number = orderNumberSchema.parse(req.params.number);
  const { found, file } = await getInvoiceFileForUser(req.auth.userId, number);
  if (!found) throw new HttpError(404, "ORDER_NOT_FOUND", `We couldn't find order ${number} on your account.`);
  // The worker usually finishes within seconds of the order; until then there is nothing to send
  const notReady = () => new HttpError(404, "INVOICE_NOT_READY", "Your invoice is still being prepared. Try again in a minute.");
  if (!file) throw notReady();

  await new Promise((resolve, reject) => {
    res.download(resolveInvoicePath(file), `invoice-${number}.pdf`, { headers: { "Cache-Control": "private, no-store" } }, (err) => {
      if (!err || res.headersSent) return resolve(); // sent, or the client went away mid-download
      reject(err.code === "ENOENT" ? notReady() : err); // in the DB but missing on disk
    });
  });
});
