"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { site } from "@/lib/site";
import { CartButton } from "./CartButton";
import { useCart } from "./CartProvider";
import { NAV_LINKS, isActive } from "./NavLinks";

export function SiteHeader() {
  const path = usePathname();
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  // Sliding "bubble" behind the active tab
  const pillNav = useRef<HTMLElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [bubble, setBubble] = useState<{ left: number; width: number; show: boolean; animate: boolean }>({ left: 0, width: 0, show: false, animate: false });
  const routeIndex = NAV_LINKS.findIndex((l) => isActive(l, path));
  const [pending, setPending] = useState<{ index: number; from: string } | null>(null);
  // While the next page loads, the bubble already sits on the tab you clicked
  const activeIndex = pending && pending.from === path ? pending.index : routeIndex;

  const measure = useCallback(
    (animate: boolean) => {
      const el = activeIndex >= 0 ? linkRefs.current[activeIndex] : null;
      if (!el) return setBubble((b) => ({ ...b, show: false, animate }));
      setBubble((b) => ({ left: el.offsetLeft, width: el.offsetWidth, show: true, animate: animate && b.show }));
    },
    [activeIndex]
  );

  useLayoutEffect(() => measure(true), [measure]);
  useEffect(() => {
    const onResize = () => measure(false);
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(() => measure(false)); // re-measure once web fonts load
    return () => window.removeEventListener("resize", onResize);
  }, [measure]);

  // Close the phone menu whenever the page changes
  useEffect(() => setOpen(false), [path]);

  // While open: lock page scroll, close on Escape, move focus into the menu
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      menuBtn.current?.focus();
    };
  }, [open]);

  return (
    <header className="site-header">
      <div className="container hdr">
        <Link href="/" className="brand" aria-label={`${site.brand} — home`}>
          {site.brand}
        </Link>

        {/* Desktop: soft pill tabs */}
        <nav aria-label="Main" className="pill-nav" ref={pillNav}>
          <span
            aria-hidden="true"
            className={`pill-bubble${bubble.animate ? " animate" : ""}`}
            style={{ transform: `translateX(${bubble.left}px)`, width: bubble.width, opacity: bubble.show ? 1 : 0 }}
          />
          {NAV_LINKS.map((l, i) => (
            <Link
              key={l.href}
              href={l.href}
              ref={(el) => {
                linkRefs.current[i] = el;
              }}
              className="pill-link"
              aria-current={isActive(l, path) ? "page" : undefined}
              data-selected={i === activeIndex ? "true" : undefined}
              onClick={() => i !== routeIndex && setPending({ index: i, from: path })}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hdr-end">
          <CartButton />
        </div>

        {/* Phone: menu button */}
        <button
          ref={menuBtn}
          type="button"
          className="menu-btn"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen(true)}
        >
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h10" />
          </svg>
          {count > 0 && <span className="cart-badge" aria-hidden="true">{count}</span>}
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="mobile-menu-top">
            <Link href="/" className="brand" style={{ fontSize: 24 }}>
              {site.brand}
            </Link>
            <button ref={closeBtn} type="button" className="icon-circle" aria-label="Close menu" onClick={() => setOpen(false)}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <nav aria-label="Main" className="mobile-links">
            {NAV_LINKS.map((l) => {
              const on = isActive(l, path);
              return (
                <Link key={l.href} href={l.href} className="mobile-link" aria-current={on ? "page" : undefined}>
                  {l.label}
                  <span aria-hidden="true">{on ? "•" : "→"}</span>
                </Link>
              );
            })}
          </nav>
          <div className="mobile-menu-foot">
            <Link href="/cart" aria-current={path === "/cart" ? "page" : undefined}>
              Cart ({count})
            </Link>
            <a href={site.social.instagram} target="_blank" rel="noreferrer">
              Instagram
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
