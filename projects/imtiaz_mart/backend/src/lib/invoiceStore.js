import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";

// Invoice PDFs live on local disk; MongoDB stores only the relative file path (order.invoice.file).
// The worker writes them, the API reads them. Both must run on the SAME machine for this to work.
// With API servers on several machines, move this to shared storage (e.g. S3).

export const invoiceRoot = path.resolve(env.INVOICE_DIR);

/** "2026-11/<orderId>.pdf": one folder per month, so no folder grows to millions of files. */
export function invoiceFileFor(order) {
  const d = new Date(order.createdAt);
  const month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  return `${month}/${order._id}.pdf`;
}

/** Absolute path, refusing anything that would land outside the invoice folder ("../.."). */
export function resolveInvoicePath(file) {
  const abs = path.resolve(invoiceRoot, file);
  if (!abs.startsWith(invoiceRoot + path.sep)) throw new Error(`Invoice path outside storage: ${file}`);
  return abs;
}

/**
 * Write to a temp file, then rename. A rename on the same disk is atomic, so a download
 * never sees a half-written PDF, even if the worker crashes in the middle of writing.
 */
export async function writeInvoiceAtomic(file, buffer) {
  const abs = resolveInvoicePath(file);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  const tmp = `${abs}.${process.pid}.tmp`;
  await fs.writeFile(tmp, buffer);
  await fs.rename(tmp, abs);
}

export async function invoiceExists(file) {
  try {
    await fs.access(resolveInvoicePath(file));
    return true;
  } catch {
    return false;
  }
}
