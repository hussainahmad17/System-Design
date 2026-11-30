import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import "./content.css";

const SUPPORT_EMAIL = "hello@scalecart.example";

const TOPICS: Record<string, string> = {
  sizing: "Sizing and fit",
  order: "An existing order",
  returns: "Returns and exchanges",
  repair: "A repair",
  account: "My account or password",
  other: "Something else",
};

// There is no message API yet, so the form hands the message to the visitor's email app
// (a mailto: link), already filled in. Nothing is lost and nothing pretends to be sent.
export default function Contact() {
  const [opened, setOpened] = useState(false);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const order = get("order");
    const subject = `${TOPICS[get("topic")] ?? "Question"}${order ? `, order ${order.toUpperCase()}` : ""}`;
    const body = `${get("message")}\n\n${get("name")}\n${get("email")}`;
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  };

  return (
    <>
      <header className="container page-head">
        <h1>Contact us</h1>
        <p>Questions about sizing, an order or a repair? We reply within one business day.</p>
      </header>

      <section className="container section contact">
        <div>
          {opened && (
            <p className="notice" role="status">
              Your email app should now be open with your message filled in. Press send there to reach us.
              If nothing opened, email us at <a href={`mailto:${SUPPORT_EMAIL}`} className="link">{SUPPORT_EMAIL}</a>.
            </p>
          )}
          <form onSubmit={onSubmit}>
            <div className="field-row">
              <div className="field"><label htmlFor="name">Name</label><input id="name" name="name" className="input" required autoComplete="name" /></div>
              <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" className="input" type="email" required autoComplete="email" /></div>
            </div>
            <div className="field">
              <label htmlFor="order">Order number (optional)</label>
              <input
                id="order" name="order" className="input" placeholder="SC-32833A06"
                pattern="[Ss][Cc]-?[0-9A-Fa-f]{8}" title="Order numbers look like SC-32833A06"
              />
            </div>
            <div className="field">
              <label htmlFor="topic">What's it about?</label>
              <select id="topic" name="topic" className="select" defaultValue="sizing">
                {Object.entries(TOPICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="message">Message</label><textarea id="message" name="message" className="textarea" required minLength={10} maxLength={2000} /></div>
            <button type="submit" className="btn btn--primary">Write the email</button>
            <p className="form-note">This opens your email app with your message ready to send.</p>
          </form>
        </div>

        <aside className="contact__info">
          <div><h2>Email</h2><p><a href={`mailto:${SUPPORT_EMAIL}`} className="link">{SUPPORT_EMAIL}</a></p></div>
          <div><h2>Phone</h2><p>+92 300 000 0000<br /><span className="muted">Monday to Saturday, 10am to 7pm</span></p></div>
          <div><h2>Workshop</h2><p>12 Tannery Lane<br />Lahore, Pakistan</p></div>
          <div><h2>Before you write</h2><p>Many answers are in our <Link to="/pages/faq" className="link">FAQ</Link>, and you can <Link to="/pages/track-order" className="link">track your order</Link> yourself.</p></div>
        </aside>
      </section>
    </>
  );
}
