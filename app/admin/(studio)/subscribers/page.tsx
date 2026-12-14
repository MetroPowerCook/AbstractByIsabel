import { getAdmin } from "@/lib/supabase/server";
import { Icon } from "@/components/Icons";

export default async function SubscribersPage() {
  const { supabase } = (await getAdmin())!;
  const { data } = await supabase.from("subscribers").select("id, email, created_at, unsubscribed_at").order("created_at", { ascending: false });
  const active = (data ?? []).filter((s) => !s.unsubscribed_at);

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
        <div className="stack" style={{ gap: 6 }}>
          <h1 className="display" style={{ fontSize: 44 }}>Subscribers</h1>
          <span className="small">{active.length} active · they get new work 48 hours early when you turn on “Email subscribers first”.</span>
        </div>
        <a href="/admin/subscribers/export" className="btn"><Icon name="download" size={16} /> Download CSV</a>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Email</th><th>Joined</th><th>Status</th></tr></thead>
          <tbody>
            {(data ?? []).length === 0 && <tr><td colSpan={3} className="small">No subscribers yet.</td></tr>}
            {(data ?? []).map((s) => (
              <tr key={s.id}>
                <td>{s.email}</td>
                <td>{new Date(s.created_at).toLocaleDateString()}</td>
                <td>{s.unsubscribed_at ? <span className="pill">Unsubscribed</span> : <span className="pill green">Active</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
