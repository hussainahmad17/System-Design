import { Link } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { collections } from "../data/catalog";

const YEAR = new Date().getFullYear();

export default function Footer() {
  const { status } = useAuth();

  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <p className="wordmark wordmark--light">Scale Cart</p>
          <p>Leather jackets, shoes, watches, sunglasses and clothing, chosen to last.</p>
          {/* A newsletter form goes here once a signup endpoint exists. A form that only pretends
              to subscribe tells people they're on a list they are not on. */}
        </div>

        <nav aria-label="Shop">
          <h2 className="footer__title">Shop</h2>
          <ul>
            {collections.map((c) => (
              <li key={c.handle}><Link to={`/collections/${c.handle}`}>{c.title}</Link></li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Help">
          <h2 className="footer__title">Help</h2>
          <ul>
            <li><Link to="/pages/track-order">Track your order</Link></li>
            <li><Link to="/pages/faq">FAQ</Link></li>
            <li><Link to="/pages/leather-care">Leather care guide</Link></li>
            <li><Link to="/pages/contact">Contact us</Link></li>
          </ul>
        </nav>

        <nav aria-label="Company">
          <h2 className="footer__title">Company</h2>
          <ul>
            <li><Link to="/pages/about">About us</Link></li>
            {status === "authed" ? (
              <li><Link to="/account">My account and orders</Link></li>
            ) : (
              <>
                <li><Link to="/account/login">Sign in</Link></li>
                <li><Link to="/account/register">Create account</Link></li>
              </>
            )}
          </ul>
        </nav>
      </div>
      <div className="container footer__base">
        <p>© {YEAR} Scale Cart</p>
        <p>Visa, Mastercard, PayPal and Apple Pay accepted</p>
      </div>
    </footer>
  );
}
