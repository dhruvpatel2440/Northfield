import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Menu, ShoppingBag, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "./Mark";
import { useTemplateCart } from "@/lib/template-cart";

export const primaryNav = [
  { to: "/work", label: "Work" },
  { to: "/services/web", label: "Web" },
  { to: "/services/design", label: "Design" },
  { to: "/market", label: "Market" },
  { to: "/pricing", label: "Pricing" },
  { to: "/about", label: "Studio" },
] as const;

export function SiteHeader({ dark }: { dark: boolean }) {
  const selection = useTemplateCart();
  const cartCount = selection.cart.length;
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => { if (desktop.matches) dialog.current?.close(); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function openMenu() {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    setOpen(true);
  }

  function closeMenu() {
    dialog.current?.close();
  }

  return (
    <header className={`site-header sticky top-0 z-50 ${dark ? "kit-dark" : ""}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <div className="container-x site-header-wrap">
        <div className="site-header-glass">
          <Link to="/" aria-label="northfield. home" className="site-home"><Wordmark /></Link>
          <nav aria-label="Primary" className="site-nav-pills">
            {primaryNav.map(({to,label}) => (
              <Link key={to} to={to} className="site-nav-link" activeProps={{ "aria-current": "page" }}>{label}</Link>
            ))}
          </nav>
          <div className="site-header-actions">
            <Link to="/cart" className="site-cart site-nav-icon" aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "pack" : "packs"}`}>
              <ShoppingBag size={18} aria-hidden />{cartCount > 0 && <span aria-hidden>{cartCount}</span>}
            </Link>
            <Link to="/login" className="site-login">Log in</Link>
            <Link to="/start" search={{}} className="site-cta site-start">Start a project <ArrowUpRight size={16} aria-hidden /></Link>
            <button type="button" className="site-nav-icon site-menu-toggle" aria-expanded={open} aria-controls="site-mobile-menu"
              aria-haspopup="dialog" aria-label="Open menu" onClick={openMenu}><Menu size={21} aria-hidden /></button>
          </div>
        </div>
      </div>
      <dialog ref={dialog} id="site-mobile-menu" aria-labelledby="site-menu-title" className="site-menu" onClose={() => setOpen(false)}
        onClick={(event) => { if (event.target === event.currentTarget) closeMenu(); }}>
        <div className="site-menu-inner">
          <div className="site-menu-heading">
            <h2 id="site-menu-title">Menu</h2>
            <button type="button" className="site-nav-icon" aria-label="Close menu" onClick={closeMenu}><X size={21} aria-hidden /></button>
          </div>
          <nav aria-label="Mobile" className="site-menu-nav">
            {primaryNav.map(({to,label}) => (
              <Link key={to} to={to} className="site-menu-link" activeProps={{ "aria-current": "page" }} onClick={closeMenu}>
                {label}<ArrowUpRight size={16} aria-hidden />
              </Link>
            ))}
          </nav>
          <div className="site-menu-actions">
            <Link to="/start" search={{}} className="site-cta" onClick={closeMenu}>Start a project <ArrowUpRight size={16} aria-hidden /></Link>
            <Link to="/book" className="site-menu-secondary" onClick={closeMenu}>Book a call</Link>
            <Link to="/login" className="site-menu-secondary" onClick={closeMenu}>Log in</Link>
          </div>
        </div>
      </dialog>
    </header>
  );
}

