import { updateOrder } from "../../actions";
import { formatPrice } from "@/lib/format";
import { getAdmin } from "@/lib/supabase/server";

type Shipping = { name?: string; phone?: string | null; address?: Record<string, string | null> };

export default async function OrdersPage() {
  const { supabase } = (await getAdmin())!;
  const { data: orders } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <>
      <h1 className="display" style={{ fontSize: 44 }}>Orders</h1>
      <p className="small" style={{ margin: 0 }}>Payments, refunds and payouts live in your Stripe dashboard. Mark orders shipped here once they&apos;re on their way.</p>
      <div className="stack" style={{ gap: 16 }}>
        {(orders ?? []).length === 0 && <div className="panel"><p className="body">No orders yet. They&apos;ll appear here the moment someone checks out.</p></div>}
        {(orders ?? []).map((o) => {
          const ship = (o.shipping ?? {}) as Shipping;
          const a = ship.address ?? {};
          return (
            <article key={o.id} className="panel" style={{ gap: 14 }}>
              <div className="row" style={{ justifyContent: "space-between", gap: 12 }}>
                <div className="stack" style={{ gap: 2 }}>
                  <strong>{o.name || o.email}</strong>
                  <span className="hint">{new Date(o.created_at).toLocaleString()} · {o.email}</span>
                </div>
                <span style={{ fontSize: 20, fontWeight: 500 }}>{formatPrice(o.amount_total_cents)}</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18 }} className="body">
                {(o.order_items ?? []).map((i: { id: string; title: string; quantity: number }) => (
                  <li key={i.id}>{i.title}{i.quantity > 1 ? ` × ${i.quantity}` : ""}</li>
                ))}
              </ul>
              <p className="small" style={{ margin: 0, whiteSpace: "pre-line" }}>
                {[ship.name, a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(" "), a.country, ship.phone].filter(Boolean).join("\n")}
              </p>
              <form action={updateOrder} className="row" style={{ gap: 10, alignItems: "flex-end" }}>
                <input type="hidden" name="id" value={o.id} />
                <div className="field" style={{ flex: "0 1 200px" }}>
                  <label className="label" htmlFor={`st-${o.id}`}>Status</label>
                  <select id={`st-${o.id}`} name="status" defaultValue={o.status} className="select">
                    <option value="paid">Paid — to ship</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="refunded">Refunded</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="field" style={{ flex: "1 1 240px" }}>
                  <label className="label" htmlFor={`tr-${o.id}`}>Tracking number</label>
                  <input id={`tr-${o.id}`} name="tracking" defaultValue={o.tracking ?? ""} className="input" />
                </div>
                <button type="submit" className="btn">Save</button>
              </form>
            </article>
          );
        })}
      </div>
    </>
  );
}
