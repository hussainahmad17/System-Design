import { useState } from "react";
import { downloadInvoice, type Order } from "../data/orders";
import { ApiError } from "../lib/http";

/** "Download invoice" for one order. Shows "Invoice being prepared" until the worker has made it. */
export function InvoiceButton({ order }: { order: Pick<Order, "number" | "invoiceReady"> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!order.invoiceReady) return <span className="muted invoice-btn">Invoice being prepared</span>;

  const onClick = async () => {
    setBusy(true);
    setError("");
    try {
      await downloadInvoice(order.number);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't download the invoice. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="invoice-btn">
      <button type="button" className="link" onClick={onClick} disabled={busy}>
        {busy ? "Downloading…" : "Download invoice"}
      </button>
      {error && <span className="field-error" role="alert">{error}</span>}
    </span>
  );
}
