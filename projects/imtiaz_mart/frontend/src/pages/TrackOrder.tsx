import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { InvoiceButton } from "../components/InvoiceButton";
import { formatPrice } from "../data/catalog";
import { fetchMyOrder, formatOrderDate, normalizeOrderNumber, STATUS_LABEL, type Order } from "../data/orders";
import { ApiError } from "../lib/http";
import "./content.css";

// The steps an order moves through. "cancelled" is shown separately, not as a step.
const STEPS = ["placed", "shipped", "delivered"] as const;

type Lookup = { number: string; attempt: number; order?: Order; error?: string };

function OrderResult({ order }: { order: Order }) {
  const current = STEPS.indexOf(order.status as (typeof STEPS)[number]);
  return (
    <div className="track__result">
      <h2>Order {order.number}</h2>
      <p className="muted">
        Placed {formatOrderDate(order.createdAt)}, shipping to {order.shipping.city}, {order.shipping.country}
      </p>

      {order.status === "cancelled" ? (
        <p className="form-error">This order was cancelled. If you didn't expect this, <Link to="/pages/contact" className="link">contact us</Link>.</p>
      ) : (
        <ol className="timeline">
          {STEPS.map((s, i) => (
            <li key={s} className={i <= current ? "is-done" : ""} aria-current={i === current ? "step" : undefined}>
              <span className="timeline__label">{STATUS_LABEL[s]}</span>
              <span className="muted">{i <= current ? "Done" : "Waiting"}</span>
            </li>
          ))}
        </ol>
      )}

      <ul className="track__items">
        {order.items.map((it) => (
          <li key={`${it.productId}:${it.size}`}>
            <span>{it.qty} × {it.name}{it.size === "One size" ? "" : `, size ${it.size}`}</span>
            <span>{formatPrice(it.lineTotalCents)}</span>
          </li>
        ))}
        <li className="track__total"><span>Total, cash on delivery</span><span>{formatPrice(order.totalCents)}</span></li>
      </ul>
      <p className="track__invoice"><InvoiceButton order={order} /></p>
    </div>
  );
}

export default function TrackOrder() {
  const { status } = useAuth();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const number = normalizeOrderNumber(params.get("order") ?? "");
  const [inputError, setInputError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [lookup, setLookup] = useState<Lookup | null>(null);

  // The order number lives in the URL (?order=SC-…), so links from the account page and the
  // order confirmation open straight to the result, and a refresh keeps it.
  useEffect(() => {
    if (status !== "authed" || !number) return;
    const controller = new AbortController();
    fetchMyOrder(number, controller.signal)
      .then((r) => setLookup({ number, attempt, order: r.order }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        setLookup({ number, attempt, error: err instanceof ApiError ? err.message : "Couldn't look up that order." });
      });
    return () => controller.abort();
  }, [status, number, attempt]);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const raw = String(new FormData(e.currentTarget).get("order") ?? "");
    const clean = normalizeOrderNumber(raw);
    if (!clean) {
      setInputError("Enter the order number from your confirmation. It looks like SC-32833A06.");
      return;
    }
    setInputError("");
    if (clean === number) setAttempt((n) => n + 1); // same number again: look it up again
    else setParams({ order: clean });
  };

  const current = lookup && lookup.number === number && lookup.attempt === attempt ? lookup : null;
  const loading = status === "authed" && !!number && !current;

  return (
    <>
      <header className="container page-head">
        <h1>Track your order</h1>
        <p>Enter the order number from your confirmation to see where it is.</p>
      </header>

      <section className="container section track">
        {status === "guest" ? (
          <div className="stitched track__gate">
            <p>Sign in to track your order. We show orders only to the account that placed them.</p>
            <Link to="/account/login" state={{ from: location.pathname + location.search }} className="btn btn--primary">
              Sign in to track
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate key={number ?? ""}>
            <div className="field">
              <label htmlFor="order">Order number</label>
              <input
                id="order" name="order" className="input" placeholder="SC-32833A06" defaultValue={number ?? ""}
                autoCapitalize="characters" spellCheck={false}
                aria-invalid={!!inputError} aria-describedby={inputError ? "order-error" : "order-hint"}
              />
              {inputError
                ? <span id="order-error" className="field-error">{inputError}</span>
                : <span id="order-hint" className="form-note">You can also see all your orders in <Link to="/account" className="link">your account</Link>.</span>}
            </div>
            <button type="submit" className="btn btn--primary btn--block" disabled={status !== "authed" || loading}>
              {loading ? "Looking up…" : "Track order"}
            </button>
          </form>
        )}

        <div aria-live="polite">
          {loading && <p className="muted">Looking up order {number}…</p>}
          {current?.error && (
            <div role="alert">
              <p className="form-error">{current.error}</p>
              <p className="muted">Check the number, or find it in <Link to="/account" className="link">your account</Link>.</p>
            </div>
          )}
          {current?.order && <OrderResult order={current.order} />}
        </div>
      </section>
    </>
  );
}
