import { createServiceClient } from "@/lib/supabase/server";
import { site } from "@/lib/site";

export const runtime = "nodejs";

const UUID = /^[0-9a-f-]{36}$/i;

function page(message: string) {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${site.brand}</title>
<body style="font-family:system-ui,sans-serif;background:#fbfaf8;color:#1a1a1a;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px;text-align:center">
<div><p style="font-family:Georgia,serif;font-size:28px;margin:0 0 12px">${site.brand}</p><p>${message}</p><p><a href="/" style="color:#1a1a1a">Back to the site</a></p></div></body>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!UUID.test(token)) return page("That unsubscribe link isn't valid.");
  await createServiceClient()
    .from("subscribers")
    .update({ unsubscribed_at: new Date().toISOString() })
    .eq("unsubscribe_token", token);
  return page("You've been unsubscribed. Sorry to see you go.");
}
