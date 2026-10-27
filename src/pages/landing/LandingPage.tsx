import { Link } from "react-router-dom";
import {
  ClipboardList,
  KeyRound,
  Lock,
  ShieldCheck,
  UserPlus,
  Wifi,
  Workflow,
} from "lucide-react";
import "./landing.css";

const services = [
  {
    icon: UserPlus,
    name: "New Employee Setup",
    price: "$90 CAD",
    description: "Get a new hire's accounts and workstation ready for their first day.",
  },
  {
    icon: KeyRound,
    name: "Account and Password Recovery",
    price: "$45 CAD",
    description: "Regain access to a locked-out account without the back-and-forth.",
  },
  {
    icon: Wifi,
    name: "Network Check",
    price: "$95 CAD",
    description: "A read-only review of Wi-Fi coverage, speed, and signal, delivered as a report.",
  },
];

const steps = [
  { title: "Choose a service", text: "Pick from a short list of fixed-scope IT services with the price shown up front." },
  { title: "Tell us what you need", text: "Describe the job in a few lines and say how urgent it is. No payment step." },
  { title: "We match a Technician", text: "Plain assigns your request automatically, so you are not waiting on a manual hand-off." },
  { title: "Track it to done", text: "Follow every status change on a clear timeline until the work is complete." },
];

const promises = [
  { icon: ShieldCheck, title: "Your business only", text: "Database-enforced privacy means one business can never see another's requests." },
  { icon: Lock, title: "No passwords, ever", text: "We never ask for credentials or card details in a request, and we say so on the form." },
  { icon: Workflow, title: "A full audit trail", text: "Every status change is recorded once, with who made it and when." },
  { icon: ClipboardList, title: "Fixed prices in CAD", text: "See the price before you submit. Prices are before tax." },
];

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-header">
        <Link className="brand" to="/">Plain</Link>
        <nav aria-label="Main navigation">
          <a href="#services">Services</a>
          <a href="#how-it-works">How it works</a>
          <a href="#trust">Why Plain</a>
        </nav>
        <div className="landing-header-actions">
          <Link className="landing-link" to="/sign-in">Sign in</Link>
          <Link className="button-link" to="/sign-up">Get started</Link>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <p className="eyebrow">IT support for small offices</p>
            <h1>IT help that is simple, fixed-price, and tracked.</h1>
            <p className="landing-lead">
              Clinics, law firms, and tax offices can request everyday IT work in minutes, see the
              price in Canadian dollars, and follow the job from submitted to done.
            </p>
            <div className="landing-cta">
              <Link className="button-link" to="/sign-up">Create your business account</Link>
              <a className="button-link landing-secondary" href="#how-it-works">See how it works</a>
            </div>
            <p className="landing-note">Early access. No payment is collected when you submit a request.</p>
          </div>

          <aside className="landing-preview" aria-label="Example request timeline">
            <p className="landing-preview-label">Request · Network Check</p>
            <ol>
              <li className="done"><span>Submitted</span><small>Request received</small></li>
              <li className="done"><span>Assigned</span><small>Matched automatically</small></li>
              <li className="current"><span>In progress</span><small>Technician is on it</small></li>
              <li><span>Completed</span><small>You are notified here</small></li>
            </ol>
          </aside>
        </section>

        <section id="services" className="landing-section" aria-labelledby="services-heading">
          <p className="eyebrow">Services</p>
          <h2 id="services-heading">A short list, priced up front</h2>
          <div className="landing-grid">
            {services.map(({ icon: Icon, name, price, description }) => (
              <article className="landing-card" key={name}>
                <Icon aria-hidden="true" size={28} />
                <h3>{name}</h3>
                <p>{description}</p>
                <p className="landing-price">{price}</p>
              </article>
            ))}
          </div>
          <p className="landing-note">Launch pricing is subject to change and shown before tax.</p>
        </section>

        <section id="how-it-works" className="landing-section landing-tint" aria-labelledby="how-heading">
          <p className="eyebrow">How it works</p>
          <h2 id="how-heading">From request to done in four steps</h2>
          <ol className="landing-steps">
            {steps.map((step) => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="trust" className="landing-section" aria-labelledby="trust-heading">
          <p className="eyebrow">Why Plain</p>
          <h2 id="trust-heading">Built to be trusted with your office</h2>
          <div className="landing-grid landing-grid-four">
            {promises.map(({ icon: Icon, title, text }) => (
              <article className="landing-card" key={title}>
                <Icon aria-hidden="true" size={26} />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-final" aria-labelledby="final-heading">
          <h2 id="final-heading">Ready to make IT requests painless?</h2>
          <p>Create an account, pick a service, and submit your first request.</p>
          <Link className="button-link" to="/sign-up">Get started</Link>
        </section>
      </main>

      <footer className="landing-footer">
        <span>© Plain</span>
        <span>Do not submit passwords or sensitive client information in a request.</span>
        <Link to="/sign-in">Sign in</Link>
      </footer>
    </div>
  );
}
