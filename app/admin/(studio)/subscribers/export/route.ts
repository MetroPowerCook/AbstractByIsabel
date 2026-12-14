import { getAdmin } from "@/lib/supabase/server";

export async function GET() {
  const admin = await getAdmin();
  if (!admin) return new Response("Not authorized", { status: 401 });
  const { data } = await admin.supabase.from("subscribers").select("email, created_at").is("unsubscribed_at", null).order("created_at");
  const csv = ["email,joined", ...(data ?? []).map((s) => `"${String(s.email).replace(/"/g, '""')}",${s.created_at}`)].join("\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="subscribers.csv"' },
  });
}
