import type { Metadata } from "next";
import { CommissionForm } from "@/components/CommissionForm";
import { site } from "@/lib/site";
import { CommissionDetails } from "@/components/CommissionDetails";

export const metadata: Metadata = { title: "Commissions" };

export default async function CommissionsPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  return (
    <section className="container section split" style={{ alignItems: "flex-start", paddingTop: 64 }}>
      <div className="stack" style={{ gap: 20 }}>
        <p className="eyebrow">Commissions &amp; questions</p>
        <h1 className="h2">A painting made for your space.</h1>
        <p className="body" style={{ fontSize: 17 }}>
          Tell {site.firstName} about the room, the palette and the size you have in mind — or ask about any piece in the shop.
          Every message gets a personal reply.
        </p>
        <CommissionDetails />
      </div>
      <div className="panel" style={{ background: "var(--ground-2)" }}>
        <CommissionForm reference={ref} />
      </div>
    </section>
  );
}
