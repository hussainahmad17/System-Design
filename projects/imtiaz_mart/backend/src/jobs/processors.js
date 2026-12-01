import { UnrecoverableError } from "bullmq";
import { invoiceExists, invoiceFileFor, writeInvoiceAtomic } from "../lib/invoiceStore.js";
import { Order } from "../modules/orders/order.model.js";
import { User } from "../modules/users/user.model.js";
import { JOB, QUEUE, enqueue, jobId } from "../queue/queues.js";
import { renderInvoicePdf } from "./invoicePdf.js";
import { sendEmail } from "./mailer.js";
import { orderConfirmationEmail, welcomeEmail } from "./templates.js";

// Every job carries only an id. The worker reads fresh data from MongoDB, so jobs stay tiny
// and no customer email or address is ever stored in Redis.
//
// Every processor is safe to run twice (BullMQ retries it after a failure or a worker crash):
//   1. skip if the "done" marker is already set in MongoDB
//   2. do the work (the email uses a Resend idempotency key, so a resend is deduplicated)
//   3. set the marker
// A crash between 2 and 3 repeats step 2 on the retry, which the idempotency key makes harmless.
//
// Errors: a plain Error is retried with backoff. UnrecoverableError (e.g. the order no longer
// exists) stops at once: retrying would fail the same way.

export async function processOrderEmail(job) {
  const { orderId } = job.data;
  const order = await Order.findById(orderId).lean();
  if (!order) throw new UnrecoverableError(`Order ${orderId} not found`);
  if (order.confirmationEmailSentAt) return { skipped: "already sent" };

  const user = await User.findById(order.userId).select("email firstName").lean();
  if (!user) throw new UnrecoverableError(`User ${order.userId} of order ${orderId} not found`);

  const emailId = await sendEmail({ to: user.email, ...orderConfirmationEmail(order, user), idempotencyKey: `order-confirmation/${orderId}` });
  await Order.updateOne({ _id: orderId }, { $set: { confirmationEmailSentAt: new Date() } });
  return { emailId };
}

export async function processWelcomeEmail(job) {
  const { userId } = job.data;
  const user = await User.findById(userId).select("email firstName username welcomeEmailSentAt").lean();
  if (!user) throw new UnrecoverableError(`User ${userId} not found`);
  if (user.welcomeEmailSentAt) return { skipped: "already sent" };

  const emailId = await sendEmail({ to: user.email, ...welcomeEmail(user), idempotencyKey: `welcome/${userId}` });
  await User.updateOne({ _id: userId }, { $set: { welcomeEmailSentAt: new Date() } });
  return { emailId };
}

export async function processInvoice(job) {
  const { orderId } = job.data;
  const order = await Order.findById(orderId).lean();
  if (!order) throw new UnrecoverableError(`Order ${orderId} not found`);
  if (order.invoice?.file && (await invoiceExists(order.invoice.file))) return { skipped: "already exists" };

  const pdf = await renderInvoicePdf(order);
  const file = invoiceFileFor(order);
  await writeInvoiceAtomic(file, pdf); // same name every time: a rerun overwrites, never duplicates
  await Order.updateOne({ _id: orderId }, { $set: { invoice: { file, bytes: pdf.length, createdAt: new Date() } } });
  return { file, bytes: pdf.length };
}

// ---------- Sweep: the safety net ----------
// The API adds jobs right after an order commits. If the queue Redis was down at that moment,
// the add failed and nothing would ever send that email. Every 10 minutes, this finds recent
// orders whose email or invoice is still missing and adds the jobs again.
// Job ids are fixed per order, so a job that is already waiting, running, or has failed for
// good is NOT added a second time: the sweep never causes duplicates or endless retries.
const SWEEP_WINDOW_MS = 24 * 60 * 60 * 1000;
const SWEEP_GRACE_MS = 5 * 60 * 1000; // younger orders are probably still being processed
const SWEEP_BATCH = 500;

export async function processSweep() {
  const now = Date.now();
  const rows = await Order.find({
    createdAt: { $gte: new Date(now - SWEEP_WINDOW_MS), $lte: new Date(now - SWEEP_GRACE_MS) },
    $or: [{ confirmationEmailSentAt: { $exists: false } }, { "invoice.file": { $exists: false } }],
  })
    .select("_id confirmationEmailSentAt invoice.file")
    .limit(SWEEP_BATCH)
    .lean();

  const adds = [];
  for (const o of rows) {
    const id = String(o._id);
    if (!o.confirmationEmailSentAt) adds.push(enqueue(QUEUE.email, JOB.orderEmail, { orderId: id }, jobId.orderEmail(id)));
    if (!o.invoice?.file) adds.push(enqueue(QUEUE.invoice, JOB.invoice, { orderId: id }, jobId.invoice(id)));
  }
  const results = await Promise.all(adds);
  const failed = results.filter((ok) => !ok).length;
  if (failed) throw new Error(`Sweep: ${failed} of ${results.length} jobs could not be added`);
  return { ordersChecked: rows.length, jobsOffered: results.length };
}
