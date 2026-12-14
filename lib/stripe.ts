import "server-only";
import Stripe from "stripe";

let stripe: Stripe | null = null;

export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not set");
  stripe ??= new Stripe(process.env.STRIPE_SECRET_KEY, { appInfo: { name: "abstract-by-isabel" } });
  return stripe;
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

/**
 * Cart contents are stored on the Stripe session as compact metadata so the
 * webhook knows exactly what was bought: "o:<artworkId>" or "p:<variantId>:<qty>", comma-separated.
 */
export function encodeItems(items: { type: "original" | "print"; id: string; quantity: number }[]) {
  return items.map((i) => (i.type === "original" ? `o:${i.id}` : `p:${i.id}:${i.quantity}`)).join(",");
}

export function decodeItems(value: string | undefined | null) {
  if (!value) return [];
  return value.split(",").map((part) => {
    const [t, id, q] = part.split(":");
    return { type: t === "o" ? ("original" as const) : ("print" as const), id, quantity: q ? parseInt(q, 10) : 1 };
  });
}
