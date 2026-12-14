import Link from "next/link";
import type { Metadata } from "next";
import { ClearCart } from "@/components/ClearCart";
import { formatPrice } from "@/lib/format";
import { getStripe } from "@/lib/stripe";
import { Icon } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  let email: string | null = null;
  let total: number | null = null;
  let paid = false;

  if (session_id?.startsWith("cs_")) {
    try {
      const session = await getStripe().checkout.sessions.retrieve(session_id);
      email = session.customer_details?.email ?? null;
      total = session.amount_total;
      paid = session.payment_status === "paid";
    } catch {}
  }

  return (
    <section className="container section stack" style={{ gap: 24, alignItems: "center", textAlign: "center", maxWidth: 680 }}>
      {paid && <ClearCart />}
      <span className="empty-icon ok"><Icon name="check" size={30} /></span>
      <p className="eyebrow">Order confirmed</p>
      <h1 className="h2">Thank you — this piece has found its home.</h1>
      <p className="lead">
        {email ? <>A receipt is on its way to <strong>{email}</strong>.</> : "A receipt is on its way to your inbox."}
        {total != null && <> Total paid: {formatPrice(total)}.</>} You&apos;ll get tracking details as soon as it ships.
      </p>
      <Link href="/shop" className="btn btn-primary">Keep browsing</Link>
    </section>
  );
}
