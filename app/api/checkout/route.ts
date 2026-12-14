import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { coverImage, imageUrl, originalAvailable } from "@/lib/format";
import { encodeItems, getStripe, siteUrl } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/server";
import type { ArtworkWithRelations, PrintVariant } from "@/lib/types";

export const runtime = "nodejs";

type InItem = { type: "original" | "print"; artworkId: string; variantId?: string; quantity?: number };

const HOLD_MINUTES = 35; // Stripe sessions expire after 30 min (the minimum); hold slightly longer.

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { items?: InItem[] } | null;
  const items = (body?.items ?? []).slice(0, 10);
  if (!items.length) return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });

  const db = createServiceClient();
  const artworkIds = [...new Set(items.map((i) => i.artworkId))];
  const { data: arts, error } = await db
    .from("artworks")
    .select("*, artwork_images(*), print_variants(*)")
    .in("id", artworkIds)
    .eq("published", true);
  if (error) return NextResponse.json({ error: "Couldn't load your items." }, { status: 500 });

  const byId = new Map((arts as ArtworkWithRelations[]).map((a) => [a.id, a]));
  const unavailable: string[] = [];
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  const bought: { type: "original" | "print"; id: string; quantity: number }[] = [];
  const reserved: string[] = [];

  for (const item of items) {
    const art = byId.get(item.artworkId);
    const key = item.type === "original" ? `o:${item.artworkId}` : `p:${item.variantId}`;
    if (!art) {
      unavailable.push(key);
      continue;
    }
    const cover = imageUrl(coverImage(art)?.storage_path);
    const images = cover && cover.startsWith("https") ? [cover] : undefined;

    if (item.type === "original") {
      if (!originalAvailable(art) || art.status === "not_for_sale" || art.price_cents == null) {
        unavailable.push(key);
        continue;
      }
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: art.price_cents,
          product_data: { name: `${art.title} — Original painting`, images, metadata: { artwork_id: art.id } },
        },
      });
      bought.push({ type: "original", id: art.id, quantity: 1 });
    } else {
      const v = (art.print_variants as PrintVariant[]).find((p) => p.id === item.variantId);
      const qty = Math.max(1, Math.min(item.quantity ?? 1, 10));
      if (!art.sell_prints || !v || v.stock < qty) {
        unavailable.push(key);
        continue;
      }
      lineItems.push({
        quantity: qty,
        price_data: {
          currency: "usd",
          unit_amount: v.price_cents,
          product_data: { name: `${art.title} — Fine art print, ${v.size_label}`, images, metadata: { artwork_id: art.id, variant_id: v.id } },
        },
      });
      bought.push({ type: "print", id: v.id, quantity: qty });
    }
  }

  if (unavailable.length) {
    return NextResponse.json(
      { error: "Some pieces in your cart were just sold or are no longer available. We've removed them — please review your cart.", unavailable },
      { status: 409 }
    );
  }

  // Hold each original so two people can't buy the same one-of-one.
  for (const b of bought.filter((b) => b.type === "original")) {
    const { data: ok } = await db.rpc("reserve_original", { p_artwork_id: b.id, p_minutes: HOLD_MINUTES });
    if (!ok) {
      await Promise.all(reserved.map((id) => db.rpc("release_original", { p_artwork_id: id })));
      return NextResponse.json(
        { error: "Someone is checking out with one of these originals right now. Please try again shortly.", unavailable: [`o:${b.id}`] },
        { status: 409 }
      );
    }
    reserved.push(b.id);
  }

  const countries = (process.env.SHIPPING_COUNTRIES || "US")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean) as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[];

  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      shipping_address_collection: { allowed_countries: countries },
      shipping_options: [
        {
          shipping_rate_data: {
            display_name: "Free insured shipping",
            type: "fixed_amount",
            fixed_amount: { amount: 0, currency: "usd" },
          },
        },
      ],
      phone_number_collection: { enabled: true },
      billing_address_collection: "auto",
      // automatic_tax: { enabled: true }, // turn on after setting up Stripe Tax
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      metadata: { items: encodeItems(bought) },
      payment_intent_data: { metadata: { items: encodeItems(bought) } },
      success_url: `${siteUrl()}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl()}/cart`,
    });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("[checkout]", e);
    await Promise.all(reserved.map((id) => db.rpc("release_original", { p_artwork_id: id })));
    return NextResponse.json({ error: "Checkout is unavailable right now. Please try again." }, { status: 500 });
  }
}
