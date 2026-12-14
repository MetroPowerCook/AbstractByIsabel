"use client";

import Link from "next/link";
import { useState } from "react";
import { ArtImage } from "@/components/ArtImage";
import { useCart } from "@/components/CartProvider";
import { formatPrice } from "@/lib/format";
import { BagIcon, Icon } from "@/components/Icons";

export default function CartPage() {
  const { items, subtotal, setQty, remove, ready } = useCart();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function checkout() {
    setLoading(true);
    setError("");
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((i) => ({ type: i.type, artworkId: i.artworkId, variantId: i.variantId, quantity: i.quantity })),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.url) {
      window.location.href = json.url;
      return;
    }
    setError(json.error || "Checkout couldn't start. Please try again.");
    if (json.unavailable) (json.unavailable as string[]).forEach((key) => remove(key));
    setLoading(false);
  }

  return (
    <section className="container section stack" style={{ gap: 32, paddingTop: 64, maxWidth: 880 }}>
      <h1 className="h2">Your cart</h1>
      {!ready ? null : items.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon"><BagIcon size={30} /></span>
          <p className="h3" style={{ fontSize: 28 }}>Your cart is empty</p>
          <p className="small" style={{ margin: 0 }}>Originals are one of a kind — when you find the one, it&apos;s held for you at checkout.</p>
          <Link href="/shop" className="btn btn-primary">Browse the shop <span className="arrow"><Icon name="arrow" size={18} /></span></Link>
        </div>
      ) : (
        <>
          <div style={{ borderTop: "1px solid var(--line)" }}>
            {items.map((i) => (
              <div key={i.key} className="cart-line">
                <Link href={`/art/${i.slug}`} className="cart-thumb" aria-label={i.title}>
                  <ArtImage path={i.image} alt="" sizes="96px" />
                </Link>
                <div className="stack" style={{ gap: 4, flex: "1 1 200px" }}>
                  <Link href={`/art/${i.slug}`} className="h3" style={{ textDecoration: "none" }}>{i.title}</Link>
                  <span className="small">{i.label}</span>
                </div>
                {i.type === "print" ? (
                  <div className="qty" role="group" aria-label={`Quantity for ${i.title}`}>
                    <button type="button" aria-label="Decrease quantity" onClick={() => setQty(i.key, i.quantity - 1)}>−</button>
                    <span aria-live="polite" style={{ minWidth: 24, textAlign: "center" }}>{i.quantity}</span>
                    <button type="button" aria-label="Increase quantity" onClick={() => setQty(i.key, i.quantity + 1)}>+</button>
                  </div>
                ) : (
                  <span className="small">One of one</span>
                )}
                <span style={{ minWidth: 90, textAlign: "right", fontWeight: 500 }}>{formatPrice(i.priceCents * i.quantity)}</span>
                <button type="button" className="btn btn-sm" onClick={() => remove(i.key)} aria-label={`Remove ${i.title}`}>Remove</button>
              </div>
            ))}
          </div>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center", gap: 24 }}>
            <div className="stack" style={{ gap: 4 }}>
              <span style={{ fontSize: 20, fontWeight: 500 }}>Subtotal {formatPrice(subtotal)}</span>
              <span className="small">Shipping and any tax are calculated at checkout.</span>
            </div>
            <button type="button" className="btn btn-primary btn-lg" onClick={checkout} disabled={loading} style={{ minWidth: 240 }}>
              {loading ? "Opening secure checkout…" : "Checkout"}
            </button>
          </div>
          {error && <p role="alert" className="notice notice-err" style={{ margin: 0 }}>{error}</p>}
        </>
      )}
    </section>
  );
}
