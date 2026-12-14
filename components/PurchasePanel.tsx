"use client";

import Link from "next/link";
import { useState } from "react";
import type { ArtworkWithRelations, PrintVariant } from "@/lib/types";
import { formatPrice, originalAvailable } from "@/lib/format";
import { useCart } from "./CartProvider";
import { BagIcon, Icon } from "./Icons";
import { TrustList } from "./TrustList";

type Option =
  | { key: string; type: "original"; label: string; sub: string; price: number | null; available: boolean }
  | { key: string; type: "print"; label: string; sub: string; price: number; available: boolean; variant: PrintVariant };

export function PurchasePanel({ art, prints, cover }: { art: ArtworkWithRelations; prints: PrintVariant[]; cover: string | null }) {
  const { add, items } = useCart();

  const options: Option[] = [];
  if (art.status !== "not_for_sale" && art.price_cents != null) {
    const available = originalAvailable(art);
    options.push({
      key: `o:${art.id}`,
      type: "original",
      label: "Original painting",
      sub: art.status === "sold" ? "Sold" : !available ? "Reserved — someone is checking out" : `One of one${art.ships_in ? ` · ships in ${art.ships_in}` : ""}`,
      price: art.price_cents,
      available,
    });
  }
  if (art.sell_prints) {
    prints.forEach((p) =>
      options.push({
        key: `p:${p.id}`,
        type: "print",
        label: `Fine art print — ${p.size_label}`,
        sub: p.stock > 0 ? `Signed${p.edition_size ? `, edition of ${p.edition_size}` : ""}` : "Sold out",
        price: p.price_cents,
        available: p.stock > 0,
        variant: p,
      })
    );
  }

  const firstAvailable = options.find((o) => o.available) ?? options[0];
  const [selectedKey, setSelectedKey] = useState(firstAvailable?.key);
  const [justAdded, setJustAdded] = useState(false);
  const selected = options.find((o) => o.key === selectedKey);
  const inCart = selected ? items.some((i) => i.key === selected.key) : false;

  if (!options.length) {
    return (
      <div className="stack" style={{ gap: 12 }}>
        <p style={{ margin: 0, fontSize: 22, fontWeight: 500 }}>{art.status === "sold" ? "Sold" : "Not currently for sale"}</p>
        <Link href={`/commissions?ref=${encodeURIComponent(art.title)}`} className="btn btn-lg">
          Commission something similar
        </Link>
      </div>
    );
  }

  function addToCart() {
    if (!selected || !selected.available || selected.price == null) return;
    add({
      key: selected.key,
      type: selected.type,
      artworkId: art.id,
      variantId: selected.type === "print" ? selected.variant.id : undefined,
      slug: art.slug,
      title: art.title,
      label: selected.type === "original" ? "Original painting" : selected.label.replace("Fine art print — ", "Print · "),
      priceCents: selected.price,
      image: cover,
      quantity: 1,
    });
    setJustAdded(true);
  }

  const originalOnlyAndSold = options.every((o) => !o.available);

  return (
    <>
      <p style={{ margin: 0, fontSize: 26, fontWeight: 500 }}>
        {selected?.type === "original" && art.status === "sold" ? "Sold" : formatPrice(selected?.price)}
      </p>

      {options.length > 1 && (
        <div role="radiogroup" aria-label="Format" className="stack" style={{ gap: 10 }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Format</span>
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={o.key === selectedKey}
              className="option"
              disabled={!o.available}
              onClick={() => {
                setSelectedKey(o.key);
                setJustAdded(false);
              }}
            >
              <span className="stack" style={{ gap: 2 }}>
                <span style={{ fontWeight: 500 }}>{o.label}</span>
                <span className="hint">{o.sub}</span>
              </span>
              <span>{o.price != null ? formatPrice(o.price) : ""}</span>
            </button>
          ))}
        </div>
      )}

      <div className="stack" style={{ gap: 12 }}>
        {justAdded || inCart ? (
          <Link href="/cart" className="btn btn-primary btn-lg">
            <Icon name="check" size={18} /> Added — view cart
          </Link>
        ) : (
          <button type="button" className="btn btn-primary btn-lg" onClick={addToCart} disabled={!selected?.available || originalOnlyAndSold}>
            {selected?.available && <BagIcon size={20} />}
            {selected?.available ? "Add to cart" : selected?.type === "original" && art.status === "sold" ? "Sold" : "Unavailable"}
          </button>
        )}
        <Link href={`/commissions?ref=${encodeURIComponent(art.title)}`} className="btn btn-lg">
          <Icon name="comment" size={18} /> Ask about this piece
        </Link>
        <TrustList />
      </div>
    </>
  );
}
