import { Link } from "react-router";

export default function NotFound() {
  return (
    <section className="container section">
      <div className="stitched panel-center">
        <span className="eyebrow">Page not found</span>
        <h1>We couldn't find that page</h1>
        <p className="lede">The link may be old, or the jacket may have sold out.</p>
        <div className="empty__ctas">
          <Link to="/" className="btn btn--primary">Go to the home page</Link>
          <Link to="/collections/best-sellers" className="btn btn--outline">Shop best sellers</Link>
        </div>
      </div>
    </section>
  );
}
