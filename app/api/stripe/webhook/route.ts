import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { sendOrderEmails } from "@/lib/email";
import { escapeHtml } from "@/lib/format";
import { decodeItems, getStripe } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await req.text(), signature, secret);
  } catch (e) {
    console.error("[webhook] bad signature", e);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const db = createServiceClient();

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status !== "paid") return NextResponse.json({ received: true });
      await fulfil(db, session);
    }

    if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
      const session = event.data.object as Stripe.Checkout.Session;
      for (const item of decodeItems(session.metadata?.items)) {
        if (item.type === "original") await db.rpc("release_original", { p_artwork_id: item.id });
      }
      revalidatePath("/", "layout");
    }
  } catch (e) {
    console.error("[webhook] handler failed", e);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 }); // Stripe will retry
  }

  return NextResponse.json({ received: true });
}

async function fulfil(db: ReturnType<typeof createServiceClient>, session: Stripe.Checkout.Session) {
  // Idempotency: Stripe can deliver the same event more than once.
  const { data: existing } = await db.from("orders").select("id").eq("stripe_session_id", session.id).maybeSingle();
  if (existing) return;

  const full = await getStripe().checkout.sessions.retrieve(session.id, { expand: ["line_items.data.price.product"] });
  const shippingDetails = full.collected_information?.shipping_details;
  const addr = shippingDetails?.address;
  const shippingHtml = addr
    ? [shippingDetails?.name, addr.line1, addr.line2, `${addr.city ?? ""}, ${addr.state ?? ""} ${addr.postal_code ?? ""}`, addr.country]
        .filter(Boolean)
        .map((s) => escapeHtml(String(s)))
        .join("<br>")
    : "—";

  const { data: order, error } = await db
    .from("orders")
    .insert({
      stripe_session_id: session.id,
      stripe_payment_intent: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id,
      email: session.customer_details?.email,
      name: session.customer_details?.name,
      amount_total_cents: session.amount_total,
      currency: session.currency,
      shipping: { ...(shippingDetails ?? {}), phone: session.customer_details?.phone ?? null },
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return; // another delivery won the race
    throw error;
  }

  const items = decodeItems(session.metadata?.items);
  const stripeLines = full.line_items?.data ?? [];
  const emailLines: { title: string; label: string; quantity: number; amount: number }[] = [];

  const productMeta = (l: Stripe.LineItem) => {
    const prod = l.price?.product;
    return prod && typeof prod === "object" && !("deleted" in prod && prod.deleted) ? (prod as Stripe.Product).metadata : {};
  };
  const findLine = (item: { type: "original" | "print"; id: string }, idx: number) =>
    stripeLines.find((l) => {
      const m = productMeta(l);
      return item.type === "original" ? m.artwork_id === item.id && !m.variant_id : m.variant_id === item.id;
    }) ?? stripeLines[idx];

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    const line = findLine(item, idx);
    const [title, label] = (line?.description ?? "Artwork — ").split(" — ");

    if (item.type === "original") {
      await db.rpc("mark_original_sold", { p_artwork_id: item.id });
      await db.from("order_items").insert({
        order_id: order.id, artwork_id: item.id, kind: "original", title: line?.description ?? "Original",
        unit_amount_cents: line?.price?.unit_amount ?? 0, quantity: 1,
      });
    } else {
      const { data: v } = await db.from("print_variants").select("artwork_id").eq("id", item.id).maybeSingle();
      await db.rpc("decrement_print_stock", { p_variant_id: item.id, p_qty: item.quantity });
      await db.from("order_items").insert({
        order_id: order.id, artwork_id: v?.artwork_id ?? null, print_variant_id: item.id, kind: "print",
        title: line?.description ?? "Print", unit_amount_cents: line?.price?.unit_amount ?? 0, quantity: item.quantity,
      });
    }
    emailLines.push({ title, label: label ?? "", quantity: item.quantity, amount: line?.amount_total ?? 0 });
  }

  revalidatePath("/", "layout");

  await sendOrderEmails({
    email: session.customer_details?.email ?? null,
    name: session.customer_details?.name ?? null,
    total: session.amount_total ?? 0,
    lines: emailLines,
    shipping: shippingHtml,
  });
}
