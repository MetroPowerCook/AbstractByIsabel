import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { getAdmin } from "@/lib/supabase/server";
import { site } from "@/lib/site";
import { Icon } from "@/components/Icons";

export default async function Dashboard() {
  const { supabase } = (await getAdmin())!;
  const since = new Date(Date.now() - 30 * 86400 * 1000).toISOString();
  const [{ data: recent }, { data: monthOrders }, { count: available }, { count: drafts }] = await Promise.all([
    supabase.from("orders").select("id, name, email, amount_total_cents, status, created_at").order("created_at", { ascending: false }).limit(5),
    supabase.from("orders").select("amount_total_cents").gte("created_at", since).neq("status", "refunded"),
    supabase.from("artworks").select("id", { count: "exact", head: true }).eq("published", true).eq("status", "available"),
    supabase.from("artworks").select("id", { count: "exact", head: true }).eq("published", false),
  ]);
  const revenue = (monthOrders ?? []).reduce((n, o) => n + (o.amount_total_cents ?? 0), 0);

  const stats = [
    { label: "Sales, last 30 days", value: formatPrice(revenue) },
    { label: "Orders, last 30 days", value: String(monthOrders?.length ?? 0) },
    { label: "Available originals", value: String(available ?? 0) },
    { label: "Drafts", value: String(drafts ?? 0) },
  ];

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
        <h1 className="display" style={{ fontSize: 44 }}>Welcome back, {site.firstName}</h1>
        <Link href="/admin/artworks/new" className="btn btn-primary"><Icon name="plus" size={14} /> Add new artwork</Link>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
        {stats.map((s) => (
          <div key={s.label} className="panel" style={{ gap: 6, padding: 24 }}>
            <span className="small">{s.label}</span>
            <span className="serif" style={{ fontSize: 36 }}>{s.value}</span>
          </div>
        ))}
      </div>
      <section className="stack" style={{ gap: 12 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Recent orders</h2>
          <Link href="/admin/orders" className="small">All orders →</Link>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Date</th><th>Buyer</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              {(recent ?? []).length === 0 && (<tr><td colSpan={4} className="small">No orders yet.</td></tr>)}
              {(recent ?? []).map((o) => (
                <tr key={o.id}>
                  <td>{new Date(o.created_at).toLocaleDateString()}</td>
                  <td>{o.name}<div className="hint">{o.email}</div></td>
                  <td>{formatPrice(o.amount_total_cents)}</td>
                  <td><span className={`pill ${o.status === "paid" ? "blue" : "green"}`}>{o.status === "paid" ? "To ship" : o.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
