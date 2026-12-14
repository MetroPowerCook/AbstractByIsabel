import "server-only";
import { Resend } from "resend";
import { escapeHtml, formatPrice } from "./format";
import { site } from "./site";
import { siteUrl } from "./stripe";

let resend: Resend | null = null;
function client() {
  if (!process.env.RESEND_API_KEY) return null;
  resend ??= new Resend(process.env.RESEND_API_KEY);
  return resend;
}

const FROM = () => process.env.EMAIL_FROM || `${site.brand} <onboarding@resend.dev>`;

/** Simple branded email wrapper. Keep markup table-free and inline-styled for email clients. */
export function layout(title: string, body: string, footer = "") {
  return `<!doctype html><html><body style="margin:0;background:#f3f1ec;font-family:Helvetica,Arial,sans-serif;color:#1a1a1a">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="font-family:Georgia,serif;font-size:26px;margin:0 0 24px">${escapeHtml(site.brand)}</p>
<div style="background:#ffffff;border-radius:20px;padding:28px">
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;line-height:1.15;margin:0 0 16px">${escapeHtml(title)}</h1>
${body}
</div>
<p style="font-size:12px;color:#5e5a52;line-height:1.6;margin:20px 4px 0">${footer || `${escapeHtml(site.artistName)} · <a href="${siteUrl()}" style="color:#5e5a52">${siteUrl().replace(/^https?:\/\//, "")}</a>`}</p>
</div></body></html>`;
}

export const p = (text: string) => `<p style="font-size:15px;line-height:1.6;margin:0 0 14px;color:#3a3731">${text}</p>`;
export const button = (href: string, label: string) =>
  `<p style="margin:20px 0 4px"><a href="${href}" style="display:inline-block;background:#1a1a1a;color:#fbfaf8;text-decoration:none;padding:14px 26px;border-radius:999px;font-size:15px">${escapeHtml(label)}</a></p>`;

export async function sendEmail(opts: { to: string | string[]; subject: string; html: string; replyTo?: string }) {
  const c = client();
  if (!c) {
    console.warn("[email] RESEND_API_KEY not set — skipping:", opts.subject);
    return;
  }
  const { error } = await c.emails.send({ from: FROM(), to: opts.to, subject: opts.subject, html: opts.html, replyTo: opts.replyTo });
  if (error) console.error("[email] send failed:", error);
}

export async function sendBatch(messages: { to: string; subject: string; html: string }[]) {
  const c = client();
  if (!c || messages.length === 0) return;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100).map((m) => ({ from: FROM(), ...m }));
    const { error } = await c.batch.send(chunk);
    if (error) console.error("[email] batch failed:", error);
  }
}

type Line = { title: string; label: string; quantity: number; amount: number };

function linesHtml(lines: Line[]) {
  return lines
    .map(
      (l) =>
        `<div style="display:flex;justify-content:space-between;border-bottom:1px solid #efece6;padding:10px 0;font-size:15px"><span>${escapeHtml(l.title)} — ${escapeHtml(l.label)}${l.quantity > 1 ? ` × ${l.quantity}` : ""}</span><span>&nbsp;${formatPrice(l.amount)}</span></div>`
    )
    .join("");
}

export async function sendOrderEmails(order: { email: string | null; name: string | null; total: number; lines: Line[]; shipping: string }) {
  const lines = linesHtml(order.lines);
  if (order.email) {
    await sendEmail({
      to: order.email,
      replyTo: process.env.ARTIST_EMAIL,
      subject: `Your order from ${site.brand}`,
      html: layout(
        "Thank you for your order",
        p(`Hi ${escapeHtml(order.name?.split(" ")[0] || "there")}, thank you for supporting my work. Here’s what you ordered:`) +
          lines +
          p(`<strong>Total: ${formatPrice(order.total)}</strong>`) +
          p(`I’ll carefully pack your piece and email tracking as soon as it ships.`) +
          p(`— ${escapeHtml(site.firstName)}`)
      ),
    });
  }
  if (process.env.ARTIST_EMAIL) {
    await sendEmail({
      to: process.env.ARTIST_EMAIL,
      subject: `New sale: ${order.lines.map((l) => l.title).join(", ")} (${formatPrice(order.total)})`,
      html: layout(
        "You made a sale",
        lines +
          p(`<strong>Total: ${formatPrice(order.total)}</strong>`) +
          p(`Buyer: ${escapeHtml(order.name || "")} &lt;${escapeHtml(order.email || "")}&gt;`) +
          p(`Ship to:<br>${order.shipping}`) +
          button(`${siteUrl()}/admin/orders`, "Open orders")
      ),
    });
  }
}
