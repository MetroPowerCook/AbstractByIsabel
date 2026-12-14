import { NextResponse } from "next/server";
import { layout, p, sendEmail } from "@/lib/email";
import { site } from "@/lib/site";
import { siteUrl } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: Request) {
  const { email } = (await req.json().catch(() => ({}))) as { email?: string };
  const clean = email?.trim().toLowerCase();
  if (!clean || !EMAIL_RE.test(clean) || clean.length > 254) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const db = createServiceClient();
  const { data: existing } = await db.from("subscribers").select("id, unsubscribed_at, unsubscribe_token").eq("email", clean).maybeSingle();

  let token = existing?.unsubscribe_token as string | undefined;
  if (existing && !existing.unsubscribed_at) return NextResponse.json({ ok: true }); // already on the list
  if (existing) {
    await db.from("subscribers").update({ unsubscribed_at: null }).eq("id", existing.id);
  } else {
    const { data, error } = await db.from("subscribers").insert({ email: clean }).select("unsubscribe_token").single();
    if (error) return NextResponse.json({ error: "Couldn't sign you up. Please try again." }, { status: 500 });
    token = data.unsubscribe_token;
  }

  await sendEmail({
    to: clean,
    subject: `You're on the list — ${site.brand}`,
    html: layout(
      "Welcome to the studio list",
      p(`Thank you for joining. You’ll see new paintings 48 hours before they’re released to the shop, plus the occasional note from the studio.`) +
        p(`— ${site.firstName}`),
      `<a href="${siteUrl()}/api/unsubscribe?token=${token}" style="color:#5e5a52">Unsubscribe</a>`
    ),
  });

  return NextResponse.json({ ok: true });
}
