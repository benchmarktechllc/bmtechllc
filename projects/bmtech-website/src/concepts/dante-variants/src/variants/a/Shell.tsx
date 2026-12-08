import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Placeholder } from "../../shared-ui/Placeholder";
import { loadPlusJakartaSans } from "../../shared-ui/fonts";
import { usePageView } from "../../shared-ui/usePageView";
import { company, ORG_URL } from "../../content";
import { NARROW_QUERY, useMedia, usePastHero } from "./hooks";
import "./tokens.css";

const brandBase = `${import.meta.env.BASE_URL}brand/`;

// A now sets its display type in C's face. main.tsx still loads Inter + Newsreader for "a" (shared, integrator-owned),
// so the display face is registered here as well: self-hosted @fontsource, no CDN.
void loadPlusJakartaSans();

export const NAV = [
  { id: "solutions", label: "Solutions", to: "/solutions" },
  { id: "industries", label: "Industries", to: "/industries" },
  { id: "work", label: "Work", to: "/work" },
  { id: "approach", label: "Approach", to: "/approach" },
  { id: "insights", label: "Insights", to: "/insights" },
  { id: "about", label: "About", to: "/about" },
] as const;

function Logo() {
  return (
    <Link to="/" className="a-logo" data-testid="a-logo" aria-label="BMTech home" data-nav="/">
      <img src={`${brandBase}favicon.svg`} alt="" width={40} height={28} className="a-logo-mark" />
      <span className="a-logo-word">BMTech</span>
    </Link>
  );
}

function NavLinks({ location }: { location: "header" | "menu" }) {
  return (
    <>
      {NAV.map((n) => (
        <NavLink key={n.id} to={n.to} className="a-nav-link" data-testid={`a-nav-${n.id}`} data-nav={n.to}>
          {n.label}
        </NavLink>
      ))}
      <span className={location === "menu" ? "a-menu-ctas" : "a-header-ctas"}>
        <Link to="/roi" className="a-btn a-btn-ghost" data-testid="a-cta-roi" data-cta="work_out_hours" data-cta-location={location}>
          Work out your hours saved
        </Link>
        <Link to="/contact" className="a-btn a-btn-primary" data-testid="a-cta-book" data-cta="book_teardown" data-cta-location={location}>
          Book a teardown
        </Link>
      </span>
    </>
  );
}

/** Full-height sheet (phone and tablet). Focus moves to the first link, Tab is trapped, Escape closes. */
function MenuSheet({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("a")?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
    if (e.key !== "Tab" || !ref.current) return;
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return (
    <div ref={ref} className="a-sheet" role="dialog" aria-modal="true" aria-label="Menu" data-testid="a-menu-sheet" onKeyDown={onKey} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) onClose(); }}>
      <nav className="a-sheet-nav" aria-label="Main">
        <NavLinks location="menu" />
      </nav>
      <button type="button" className="a-sheet-close" onClick={onClose}>Close menu</button>
    </div>
  );
}

function Header() {
  const narrow = useMedia(NARROW_QUERY);
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { if (!narrow) setOpen(false); }, [narrow]);
  const close = () => { setOpen(false); btn.current?.focus(); };
  return (
    <header className="a-header">
      <div className="a-container a-header-row">
        <Logo />
        {narrow ? (
          <button ref={btn} type="button" className="a-menu-btn" data-testid="a-menu" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
            Menu
          </button>
        ) : (
          <nav className="a-nav" aria-label="Main">
            <NavLinks location="header" />
          </nav>
        )}
      </div>
      {narrow && open ? <MenuSheet onClose={close} /> : null}
    </header>
  );
}

function StickyCta() {
  const past = usePastHero();
  if (!past) return null;
  return (
    <div className="a-sticky">
      <div className="a-container a-sticky-row">
        <span className="a-sticky-text">Start with one process. Agree one number. You own the result.</span>
        <Link to="/contact" className="a-sticky-link" data-testid="a-sticky-cta" data-cta="book_teardown" data-cta-location="sticky">
          Book a teardown
        </Link>
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="a-footer">
      <div className="a-container a-footer-grid">
        <div className="a-footer-brand">
          <Logo />
          <p>{company.blurb}</p>
        </div>
        <nav aria-label="Footer" className="a-footer-nav">
          {NAV.map((n) => <Link key={n.id} to={n.to} data-nav={n.to}>{n.label}</Link>)}
          <Link to="/roi" data-nav="/roi">Work out your hours saved</Link>
          <Link to="/contact" data-nav="/contact">Book a teardown</Link>
        </nav>
        <div className="a-footer-contact">
          <p>Email: <Placeholder id="PH-01" /></p>
          <p><a href={ORG_URL} rel="noopener noreferrer" target="_blank">GitHub organization</a></p>
          <p>Privacy: <Placeholder id="PH-06" /></p>
        </div>
      </div>
      <div className="a-container a-footer-base">
        <span>{company.name} · {company.location}</span>
        <span>© {new Date().getFullYear()} {company.name}</span>
      </div>
    </footer>
  );
}

/** Layout route: skip link, header, routed page, footer, sticky CTA. */
export default function Shell() {
  usePageView();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="a-app">
      <a href="#main" className="a-skip">Skip to main content</a>
      <Header />
      <Outlet />
      <Footer />
      <StickyCta />
    </div>
  );
}
