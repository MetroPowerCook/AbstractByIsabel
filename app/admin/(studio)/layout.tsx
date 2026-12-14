import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "../actions";
import { AdminNav } from "@/components/admin/AdminNav";
import { createClient, getAdmin } from "@/lib/supabase/server";
import { site } from "@/lib/site";
import { Icon } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Studio admin", robots: { index: false, follow: false } };

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  if (!admin) {
    const { data } = await (await createClient()).auth.getUser();
    if (!data.user) redirect("/admin/login");
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }}>
        <div className="panel" style={{ maxWidth: 460 }}>
          <h1 className="h3">This account isn&apos;t an admin yet</h1>
          <p className="body">
            Signed in as {data.user.email}. Run <code>supabase/make-admin.sql</code> with this email in the Supabase SQL Editor, then refresh.
          </p>
          <form action={signOut}><button className="btn">Sign out</button></form>
        </div>
      </main>
    );
  }

  const { supabase } = admin;
  const [{ count: artworks }, { count: orders }, { count: commissions }, { count: subscribers }] = await Promise.all([
    supabase.from("artworks").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "paid"),
    supabase.from("commission_requests").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("subscribers").select("id", { count: "exact", head: true }).is("unsubscribed_at", null),
  ]);

  return (
    <div className="admin">
      <aside className="admin-side">
        <div className="stack" style={{ gap: 2, padding: "0 12px" }}>
          <span className="serif" style={{ fontSize: 26, color: "var(--ground)" }}>{site.brand}</span>
          <span style={{ fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase", color: "#a8a39a" }}>Studio admin</span>
        </div>
        <AdminNav counts={{ artworks: artworks ?? 0, orders: orders ?? 0, commissions: commissions ?? 0, subscribers: subscribers ?? 0 }} />
        <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 14, background: "#2a2724" }}>
          <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: 999, background: "#8fa3a8", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)", fontWeight: 600, flex: "none" }}>
            {site.firstName.slice(0, 1)}
          </span>
          <span className="stack" style={{ fontSize: 13, minWidth: 0 }}>
            <span style={{ color: "var(--ground)", overflow: "hidden", textOverflow: "ellipsis" }}>{admin.user.email}</span>
            <span className="row" style={{ gap: 10 }}>
              <Link href="/" style={{ color: "#a8a39a" }}>View site</Link>
              <form action={signOut}>
                <button type="submit" style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "none", border: 0, padding: 0, color: "#a8a39a", cursor: "pointer", fontSize: 13 }}><Icon name="signout" size={13} />Sign out</button>
              </form>
            </span>
          </span>
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
