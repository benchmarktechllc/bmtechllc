import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { industries } from "../../content";
import { Chevron, MenuIcon } from "./icons";
import { useCompact } from "./useMedia";

const NAV = [
  { id: "solutions", label: "Solutions", to: "/solutions" },
  { id: "work", label: "Work", to: "/work" },
  { id: "approach", label: "Approach", to: "/approach" },
  { id: "experts", label: "Experts", to: "/experts" },
  { id: "insights", label: "Insights", to: "/insights" },
];

function Logo() {
  return (
    <Link to="/" className="c-logo" data-testid="c-logo" aria-label="BMTech home">
      <img src={`${import.meta.env.BASE_URL}brand/favicon.svg`} alt="" width="40" height="28" />
      <span>BMTech</span>
    </Link>
  );
}

function Ctas({ where }: { where: string }) {
  return (
    <>
      <Link to="/book" className="c-link" data-testid="c-cta-book" data-cta="book_call" data-cta-location={where}>Book a call</Link>
      <Link to="/assessment" className="c-btn c-btn--primary" data-testid="c-cta-assess" data-cta="assessment" data-cta-location={where}>Get my AI fit assessment</Link>
    </>
  );
}

function IndustriesMenu() {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const items = () => Array.from(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  useEffect(() => { if (open) items()[0]?.focus(); }, [open]);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  const close = (refocus: boolean) => { setOpen(false); if (refocus) btn.current?.focus(); };
  const onKey = (e: KeyboardEvent) => {
    const els = items();
    const at = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") { e.preventDefault(); close(true); }
    else if (e.key === "ArrowDown") { e.preventDefault(); els[(at + 1) % els.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); els[(at - 1 + els.length) % els.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); els[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); els[els.length - 1]?.focus(); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div className="c-ind" ref={root} onKeyDown={open ? onKey : undefined}>
      <button ref={btn} type="button" data-testid="c-ind-menu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Industries <Chevron />
      </button>
      {open && (
        <div className="c-ind__list" role="menu" aria-label="Industries" data-testid="c-ind-menu-list" ref={list}>
          {industries.map((i) => (
            <a key={i.slug} role="menuitem" tabIndex={-1} href={`${import.meta.env.BASE_URL}c/for/${i.slug}`} data-testid={`c-ind-menu-${i.slug}`} data-nav={`for/${i.slug}`}
              onClick={(e) => { e.preventDefault(); navigate(`/for/${i.slug}`); close(false); }}>
              {i.name}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function Sheet({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector<HTMLElement>("a")?.focus(); }, []);
  const trap = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
    if (e.key !== "Tab") return;
    const f = Array.from(ref.current!.querySelectorAll<HTMLElement>("a[href], button"));
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return (
    <div className="c-sheet" role="dialog" aria-modal="true" aria-label="Menu" data-testid="c-menu-sheet" ref={ref} onKeyDown={trap}>
      <h2>Industries</h2>
      <ul>
        {industries.map((i) => (
          <li key={i.slug}><Link to={`/for/${i.slug}`} data-testid={`c-ind-menu-${i.slug}`} data-nav={`for/${i.slug}`}>{i.name}</Link></li>
        ))}
      </ul>
      <h2>Explore</h2>
      <ul>
        {NAV.map((n) => <li key={n.id}><Link to={n.to} data-testid={`c-nav-${n.id}`} data-nav={n.id}>{n.label}</Link></li>)}
      </ul>
      <Link to="/assessment" className="c-btn c-btn--primary c-btn--lg" data-testid="c-cta-assess" data-cta="assessment" data-cta-location="menu">Get my AI fit assessment</Link>
      <Link to="/book" className="c-btn c-btn--ghost c-btn--lg" data-testid="c-cta-book" data-cta="book_call" data-cta-location="menu">Book a call</Link>
    </div>
  );
}

export function Header() {
  const compact = useCompact();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { if (!compact) setOpen(false); }, [compact]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);
  const close = () => { setOpen(false); toggle.current?.focus(); };

  return (
    <header className="c-header">
      <div className="c-wrap c-header__row">
        <Logo />
        {compact ? (
          <button ref={toggle} type="button" className="c-menu-btn" data-testid="c-menu" aria-expanded={open} aria-label="Menu" onClick={() => setOpen((o) => !o)}>
            <MenuIcon open={open} /> <span>{open ? "Close" : "Menu"}</span>
          </button>
        ) : (
          <>
            <nav className="c-nav" aria-label="Main">
              <IndustriesMenu />
              {NAV.map((n) => (
                <NavLink key={n.id} to={n.to} data-testid={`c-nav-${n.id}`} data-nav={n.id}>{n.label}</NavLink>
              ))}
            </nav>
            <div className="c-header__cta"><Ctas where="header" /></div>
          </>
        )}
      </div>
      {compact && open && <Sheet onClose={close} />}
    </header>
  );
}
