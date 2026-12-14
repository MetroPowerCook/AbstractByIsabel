import { NextResponse } from "next/server";
import { button, layout, p, sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/format";
import { site } from "@/lib/site";
import { siteUrl } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const cut = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (cut(body.company, 100)) return NextResponse.json({ ok: true }); // honeypot: silently drop bots

  const data = {
    name: cut(body.name, 120),
    email: cut(body.email, 254).toLowerCase(),
    size: cut(body.size, 120) || null,
    budget: cut(body.budget, 60) || null,
    timeline: cut(body.timeline, 60) || null,
    message: cut(body.message, 5000),
  };
  if (!data.name || !EMAIL_RE.test(data.email) || data.message.length < 5) {
    return NextResponse.json({ error: "Please add your name, a valid email and a short message." }, { status: 400 });
  }

  const { error } = await createServiceClient().from("commission_requests").insert(data);
  if (error) return NextResponse.json({ error: "Couldn't send your message. Please try again." }, { status: 500 });

  const details = [
    data.size && `Size: ${escapeHtml(data.size)}`,
    data.budget && `Budget: ${escapeHtml(data.budget)}`,
    data.timeline && `Timeline: ${escapeHtml(data.timeline)}`,
  ]
    .filter(Boolean)
    .join("<br>");

  if (process.env.ARTIST_EMAIL) {
    await sendEmail({
      to: process.env.ARTIST_EMAIL,
      replyTo: data.email,
      subject: `New commission request from ${data.name}`,
      html: layout(
        "New commission request",
        p(`<strong>${escapeHtml(data.name)}</strong> &lt;${escapeHtml(data.email)}&gt;`) +
          (details ? p(details) : "") +
          p(escapeHtml(data.message).replace(/\n/g, "<br>")) +
          p("Reply to this email to answer them directly.") +
          button(`${siteUrl()}/admin/commissions`, "Open commission requests")
      ),
    });
  }

  await sendEmail({
    to: data.email,
    replyTo: process.env.ARTIST_EMAIL,
    subject: `Thanks for reaching out — ${site.brand}`,
    html: layout(
      "Thank you — I got your message",
      p(`Hi ${escapeHtml(data.name.split(" ")[0])}, thank you for getting in touch. I read every message personally and will reply within ${site.commissionReplyDays} days.`) +
        p(`— ${site.firstName}`)
    ),
  });

  return NextResponse.json({ ok: true });
}
