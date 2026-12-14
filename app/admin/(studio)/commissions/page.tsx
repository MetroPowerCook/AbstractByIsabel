import { updateCommission } from "../../actions";
import { getAdmin } from "@/lib/supabase/server";

export default async function CommissionsAdmin() {
  const { supabase } = (await getAdmin())!;
  const { data } = await supabase.from("commission_requests").select("*").order("created_at", { ascending: false }).limit(200);

  return (
    <>
      <h1 className="display" style={{ fontSize: 44 }}>Commission requests</h1>
      <div className="stack" style={{ gap: 16 }}>
        {(data ?? []).length === 0 && <div className="panel"><p className="body">No requests yet.</p></div>}
        {(data ?? []).map((c) => (
          <article key={c.id} className="panel" style={{ gap: 12 }}>
            <div className="row" style={{ justifyContent: "space-between", gap: 12 }}>
              <div className="stack" style={{ gap: 2 }}>
                <strong>{c.name}</strong>
                <a href={`mailto:${c.email}`} className="small">{c.email}</a>
              </div>
              <span className="hint">{new Date(c.created_at).toLocaleString()}</span>
            </div>
            <p className="small" style={{ margin: 0 }}>
              {[c.size && `Size: ${c.size}`, c.budget && `Budget: ${c.budget}`, c.timeline && `Timeline: ${c.timeline}`].filter(Boolean).join(" · ")}
            </p>
            <p className="body" style={{ whiteSpace: "pre-line" }}>{c.message}</p>
            <form action={updateCommission} className="row" style={{ gap: 10, alignItems: "center" }}>
              <input type="hidden" name="id" value={c.id} />
              <label className="sr-only" htmlFor={`cs-${c.id}`}>Status</label>
              <select id={`cs-${c.id}`} name="status" defaultValue={c.status} className="select" style={{ width: 220 }}>
                <option value="new">New</option>
                <option value="in_conversation">In conversation</option>
                <option value="accepted">Accepted</option>
                <option value="declined">Declined</option>
                <option value="done">Done</option>
              </select>
              <button type="submit" className="btn">Save</button>
              <a href={`mailto:${c.email}?subject=${encodeURIComponent("Your commission request")}`} className="btn btn-primary">Reply by email</a>
            </form>
          </article>
        ))}
      </div>
    </>
  );
}
