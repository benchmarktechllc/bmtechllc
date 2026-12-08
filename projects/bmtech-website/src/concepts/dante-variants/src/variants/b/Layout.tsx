import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { company, ORG_URL } from "../../content";
import { Placeholder, usePageView } from "../../shared-ui";
import { useDialog } from "./useDialog";
import { useHideOnScroll } from "./useHideOnScroll";
import { useIsPhone } from "./useMedia";
import "./tokens.css";
import "./b.css";
import "./pages.css";

const LOGO = `${import.meta.env.BASE_URL}brand/favicon.svg`;

export const NAV = [
  { id: "lab", to: "/lab", label: "Lab" },
  { id: "solutions", to: "/solutions", label: "Solutions" },
  { id: "work", to: "/work", label: "Work" },
  { id: "approach", to: "/approach", label: "Approach" },
  { id: "team", to: "/team", label: "Team" },
  { id: "insights", to: "/insights", label: "Insights" },
] as const;

const TABS = [
  { id: "lab", to: "/lab", label: "Lab" },
  { id: "solutions", to: "/solutions", label: "Solutions" },
  { id: "work", to: "/work", label: "Work" },
  { id: "start", to: "/start", label: "Start" },
] as const;

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      {NAV.map((n) => (
        <NavLink key={n.id} to={n.to} data-testid={`b-nav-${n.id}`} data-nav={n.to} className="b-navlink" onClick={onNavigate}>
          {n.label}
        </NavLink>
      ))}
    </>
  );
}

function MenuSheet({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, true, onClose);
  return (
    <div className="b-scrim" onClick={onClose}>
      <div ref={ref} className="b-sheet" role="dialog" aria-modal="true" aria-label="Menu" data-testid="b-menu-sheet" onClick={(e) => e.stopPropagation()}>
        <nav aria-label="Primary" className="b-sheet-nav">
          <NavLinks onNavigate={onClose} />
        </nav>
        <Link to="/start?skip=assessment" className="b-btn b-btn-primary b-btn-block" data-testid="b-cta-start" data-cta="tell_us" data-cta-location="menu" onClick={onClose}>
          Tell us about a process
        </Link>
        <Link to="/start" className="b-link b-link-quiet" data-testid="b-cta-fit" data-cta="check_fit" data-cta-location="menu" onClick={onClose}>Check fit first (2 min)</Link>
      </div>
    </div>
  );
}

function Header({ phone }: { phone: boolean }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { if (!phone) setOpen(false); }, [phone]);
  return (
    <header className="b-header">
      <div className="b-header-in">
        <Link to="/" className="b-logo" data-testid="b-logo" aria-label="BMTech home">
          <img src={LOGO} alt="" width={41} height={29} />
          <span>BMTech</span>
        </Link>
        {phone ? (
          <button type="button" className="b-btn b-btn-ghost b-menu-btn" data-testid="b-menu" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            Menu
          </button>
        ) : (
          <>
            <nav aria-label="Primary" className="b-nav"><NavLinks /></nav>
            <Link to="/start?skip=assessment" className="b-btn b-btn-primary" data-testid="b-cta-start" data-cta="tell_us" data-cta-location="header">
              Tell us about a process
            </Link>
            <Link to="/start" className="b-link b-link-quiet" data-testid="b-cta-fit" data-cta="check_fit" data-cta-location="header">Check fit first (2 min)</Link>
          </>
        )}
      </div>
      {phone && open ? <MenuSheet onClose={() => { setOpen(false); }} /> : null}
    </header>
  );
}

function TabBar() {
  const { pathname } = useLocation();
  const [hidden, show] = useHideOnScroll();
  return (
    <nav className="b-tabbar" aria-label="Sections" data-hidden={hidden ? "true" : "false"} onFocus={show}>
      {TABS.map((t) => {
        const active = pathname === t.to || pathname.startsWith(`${t.to}/`) || (t.id === "lab" && pathname === "/");
        return (
          <Link key={t.id} to={t.to} data-testid={`b-tab-${t.id}`} data-nav={t.to} className="b-tab" aria-current={active ? "page" : undefined}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Footer() {
  return (
    <footer className="b-footer">
      <div className="b-wrap b-footer-in">
        <div className="b-footer-brand">
          <p className="b-footer-name">BMTech · {company.location}</p>
          <p className="b-muted">{company.description}</p>
          <p className="b-mono b-muted">
            Contact: <Placeholder id="PH-01" />
          </p>
        </div>
        <nav aria-label="Footer" className="b-footer-nav">
          {NAV.map((n) => (
            <Link key={n.id} to={n.to} className="b-footer-link">{n.label}</Link>
          ))}
          <Link to="/start" className="b-footer-link">Start</Link>
          <a className="b-footer-link" href={ORG_URL} target="_blank" rel="noreferrer">GitHub</a>
        </nav>
        <p className="b-mono b-muted b-footer-note">
          The demos use sample data and send nothing. Privacy and terms: <Placeholder id="PH-06" />
        </p>
      </div>
    </footer>
  );
}

export default function Layout() {
  usePageView();
  const phone = useIsPhone();
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) return;
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return (
    <div className="b-app">
      <a href="#main" className="b-skip">Skip to content</a>
      <Header phone={phone} />
      <Outlet />
      <Footer />
      {phone ? <TabBar /> : null}
    </div>
  );
}
