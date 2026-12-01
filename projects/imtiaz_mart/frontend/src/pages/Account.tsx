import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { InvoiceButton } from "../components/InvoiceButton";
import { fetchMyOrders, formatOrderDate, STATUS_LABEL, type Order } from "../data/orders";
import { formatPrice } from "../data/catalog";
import { ApiError } from "../lib/http";
import "./content.css";

// Each result remembers which attempt it answers, so "loading" is derived (no extra flag)
type OrdersResult = { attempt: number; orders?: Order[]; error?: string };

function Orders() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<OrdersResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchMyOrders(controller.signal)
      .then((r) => setResult({ attempt, orders: r.orders }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        setResult({ attempt, error: err instanceof ApiError ? err.message : "Couldn't load your orders." });
      });
    return () => controller.abort();
  }, [attempt]);

  if (!result || result.attempt !== attempt) return <p className="muted" role="status">Loading your orders…</p>;
  if (result.error) {
    return (
      <div role="alert">
        <p className="form-error">{result.error}</p>
        <button className="btn btn--outline" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
      </div>
    );
  }
  if (!result.orders?.length) {
    return (
      <>
        <p className="muted">You haven't placed any orders yet.</p>
        <Link to="/collections/best-sellers" className="btn btn--outline">Shop best sellers</Link>
      </>
    );
  }

  return (
    <>
      <ul className="order-list">
        {result.orders.map((o) => {
          const count = o.items.reduce((n, i) => n + i.qty, 0);
          return (
            <li key={o.id} className="order-row">
              <div>
                <p className="order-row__num">{o.number}</p>
                <p className="muted">
                  {formatOrderDate(o.createdAt)} · {count} item{count === 1 ? "" : "s"} · {formatPrice(o.totalCents)}
                </p>
              </div>
              <span className={`status status--${o.status}`}>{STATUS_LABEL[o.status]}</span>
              <div className="order-row__actions">
                <InvoiceButton order={o} />
                <Link to={`/pages/track-order?order=${o.number}`} className="link">Details</Link>
              </div>
            </li>
          );
        })}
      </ul>
      {result.orders.length >= 10 && <p className="form-note">Showing your 10 most recent orders.</p>}
    </>
  );
}

export default function Account() {
  const { status, user, logout, logoutAll } = useAuth();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (status === "loading") return <div className="page-loading" role="status" aria-label="Loading account" />;
  if (status === "guest" || !user) return <Navigate to="/account/login" state={{ from: location.pathname }} replace />;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch {
      setError("Couldn't sign you out everywhere. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <>
      <header className="container page-head">
        <h1>Hello, {user.firstName}</h1>
        <p>Manage your account and see your orders.</p>
      </header>

      <section className="container section account">
        <div className="account__orders">
          <h2>Your orders</h2>
          <Orders />
        </div>

        <div>
          <h2 className="account__subhead">Your details</h2>
          <dl className="account__details">
            <div><dt>Name</dt><dd>{user.firstName} {user.lastName}</dd></div>
            <div><dt>Username</dt><dd>{user.username}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
          </dl>
        </div>

        <div className="account__actions">
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn--primary" disabled={busy} onClick={() => run(logout)}>Sign out</button>
          <button className="link account__all" disabled={busy} onClick={() => run(logoutAll)}>Sign out on all devices</button>
        </div>
      </section>
    </>
  );
}
