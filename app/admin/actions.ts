"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { button, layout, p, sendBatch } from "@/lib/email";
import { coverImage, dollarsToCents, escapeHtml, imageUrl, metaLine, slugify } from "@/lib/format";
import { site } from "@/lib/site";
import { siteUrl } from "@/lib/stripe";
import { createClient, createServiceClient, getAdmin } from "@/lib/supabase/server";
import type { ArtworkStatus, ArtworkWithRelations } from "@/lib/types";

export interface ArtworkPayload {
  id?: string;
  title: string;
  series_id: string | null;
  year: string;
  medium: string;
  width: string;
  height: string;
  depth: string;
  unit: "in" | "cm";
  description: string;
  tags: string[];
  price: string;
  status: ArtworkStatus;
  sell_prints: boolean;
  variants: { id?: string; size_label: string; edition_size: string; price: string; stock: string }[];
  packed_weight_lb: string;
  ships_in: string;
  featured: boolean;
  hidden: boolean;
  email_subscribers_first: boolean;
  images: { storage_path: string; alt: string; label: string }[];
  publish: boolean;
}

export type SaveResult = { ok: true; id: string; slug: string; notified?: number } | { ok: false; error: string };

const num = (v: string) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};
const int = (v: string) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
};

async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) throw new Error("Not authorized");
  return admin;
}

async function uniqueSlug(db: Awaited<ReturnType<typeof createClient>>, title: string, selfId?: string) {
  const base = slugify(title);
  const { data } = await db.from("artworks").select("id, slug").like("slug", `${base}%`);
  const taken = new Set((data ?? []).filter((r) => r.id !== selfId).map((r) => r.slug));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

export async function saveArtwork(input: ArtworkPayload): Promise<SaveResult> {
  try {
    const { supabase: db } = await requireAdmin();
    const title = input.title.trim();
    if (!title) return { ok: false, error: "Add a title." };
    const price_cents = dollarsToCents(input.price);
    if (input.publish && input.status === "available" && price_cents == null && !input.sell_prints) {
      return { ok: false, error: "Set a price, or change the status to “Not for sale”." };
    }
    if (input.publish && input.images.length === 0) return { ok: false, error: "Add at least one image before publishing." };

    const variants = input.sell_prints
      ? input.variants
          .filter((v) => v.size_label.trim())
          .map((v, i) => ({
            id: v.id,
            size_label: v.size_label.trim(),
            edition_size: int(v.edition_size),
            price_cents: dollarsToCents(v.price),
            stock: Math.max(0, int(v.stock) ?? 0),
            sort: i,
          }))
      : [];
    if (variants.some((v) => v.price_cents == null)) return { ok: false, error: "Every print size needs a price." };

    // Existing row (for slug + publish state)
    let existing: Pick<ArtworkWithRelations, "id" | "slug" | "title" | "published" | "public_at" | "subscribers_notified_at"> | null = null;
    if (input.id) {
      const { data } = await db.from("artworks").select("id, slug, title, published, public_at, subscribers_notified_at").eq("id", input.id).single();
      existing = data;
    }

    const now = new Date();
    const slug = existing && existing.published ? existing.slug : await uniqueSlug(db, title, existing?.id);
    const firstPublish = input.publish && !existing?.published;
    const public_at = firstPublish
      ? new Date(now.getTime() + (input.email_subscribers_first ? 48 * 3600 * 1000 : 0)).toISOString()
      : existing?.public_at ?? null;

    const row = {
      slug,
      title,
      series_id: input.series_id || null,
      year: int(input.year),
      medium: input.medium.trim() || null,
      width: num(input.width),
      height: num(input.height),
      depth: num(input.depth),
      unit: input.unit,
      description: input.description.trim() || null,
      tags: input.tags.map((t) => t.trim()).filter(Boolean),
      price_cents,
      status: input.status,
      sell_prints: input.sell_prints,
      packed_weight_lb: num(input.packed_weight_lb),
      ships_in: input.ships_in || null,
      featured: input.featured,
      hidden: input.hidden,
      email_subscribers_first: input.email_subscribers_first,
      published: input.publish,
      ...(firstPublish ? { published_at: now.toISOString() } : {}),
      public_at,
    };

    let id = existing?.id;
    if (id) {
      const { error } = await db.from("artworks").update(row).eq("id", id);
      if (error) throw error;
    } else {
      const { data, error } = await db.from("artworks").insert(row).select("id").single();
      if (error) throw error;
      id = data.id as string;
    }

    // Only one piece is "featured" in the homepage hero
    if (input.featured) await db.from("artworks").update({ featured: false }).neq("id", id).eq("featured", true);

    // Images: replace rows, then delete storage files that are no longer used
    const { data: oldImages } = await db.from("artwork_images").select("storage_path").eq("artwork_id", id);
    await db.from("artwork_images").delete().eq("artwork_id", id);
    if (input.images.length) {
      const { error } = await db.from("artwork_images").insert(
        input.images.map((img, i) => ({
          artwork_id: id,
          storage_path: img.storage_path,
          alt: img.alt.trim() || null,
          label: img.label.trim() || null,
          sort: i,
        }))
      );
      if (error) throw error;
    }
    const keep = new Set(input.images.map((i) => i.storage_path));
    const orphaned = (oldImages ?? []).map((r) => r.storage_path as string).filter((p) => !keep.has(p));
    if (orphaned.length) await db.storage.from("artwork-images").remove(orphaned);

    // Print variants: update kept, insert new, delete removed
    const { data: oldVariants } = await db.from("print_variants").select("id").eq("artwork_id", id);
    const keepIds = new Set(variants.filter((v) => v.id).map((v) => v.id));
    const removeIds = (oldVariants ?? []).map((v) => v.id as string).filter((vid) => !keepIds.has(vid));
    if (removeIds.length) await db.from("print_variants").delete().in("id", removeIds);
    for (const v of variants) {
      const { id: vid, ...vals } = v;
      if (vid) await db.from("print_variants").update(vals).eq("id", vid);
      else await db.from("print_variants").insert({ ...vals, artwork_id: id });
    }

    // Early access email to subscribers (once per artwork)
    let notified: number | undefined;
    if (input.publish && input.email_subscribers_first && !existing?.subscribers_notified_at) {
      notified = await notifySubscribers(id);
    }

    revalidatePath("/", "layout");
    return { ok: true, id, slug, notified };
  } catch (e) {
    console.error("[saveArtwork]", e);
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't save. Please try again." };
  }
}

async function notifySubscribers(artworkId: string) {
  const service = createServiceClient();
  const { data: art } = await service
    .from("artworks")
    .select("*, artwork_images(*), print_variants(*), series(id,name,slug)")
    .eq("id", artworkId)
    .single();
  if (!art) return 0;
  const a = art as ArtworkWithRelations;
  const { data: subs } = await service.from("subscribers").select("email, unsubscribe_token").is("unsubscribed_at", null);
  if (!subs?.length) return 0;

  const img = imageUrl(coverImage(a)?.storage_path);
  const url = `${siteUrl()}/art/${a.slug}`;
  const body =
    (img ? `<p style="margin:0 0 18px"><img src="${img}" alt="${escapeHtml(coverImage(a)?.alt || a.title)}" style="width:100%;border-radius:14px"></p>` : "") +
    p(`<strong>${escapeHtml(a.title)}</strong>${metaLine(a) ? ` — ${escapeHtml(metaLine(a))}` : ""}`) +
    p(`You’re seeing this 48 hours before it goes up in the shop. If it speaks to you, it’s yours to claim first.`) +
    button(url, "See it first");

  await sendBatch(
    subs.map((s) => ({
      to: s.email as string,
      subject: `First look: ${a.title}`,
      html: layout("New work, just for you", body, `<a href="${siteUrl()}/api/unsubscribe?token=${s.unsubscribe_token}" style="color:#5e5a52">Unsubscribe</a> · ${escapeHtml(site.brand)}`),
    }))
  );
  await service.from("artworks").update({ subscribers_notified_at: new Date().toISOString() }).eq("id", artworkId);
  return subs.length;
}

export async function deleteArtwork(id: string) {
  const { supabase: db } = await requireAdmin();
  const { data: imgs } = await db.from("artwork_images").select("storage_path").eq("artwork_id", id);
  if (imgs?.length) await db.storage.from("artwork-images").remove(imgs.map((i) => i.storage_path as string));
  await db.from("artworks").delete().eq("id", id);
  revalidatePath("/", "layout");
  redirect("/admin/artworks");
}

export async function createSeries(name: string) {
  const { supabase: db } = await requireAdmin();
  const clean = name.trim();
  if (!clean) return null;
  const { data, error } = await db.from("series").insert({ name: clean, slug: slugify(clean) }).select("id, name").single();
  if (error) return null;
  revalidatePath("/", "layout");
  return data as { id: string; name: string };
}

export async function updateOrder(formData: FormData) {
  const { supabase: db } = await requireAdmin();
  const id = String(formData.get("id"));
  await db
    .from("orders")
    .update({ status: String(formData.get("status")), tracking: String(formData.get("tracking") || "") || null })
    .eq("id", id);
  revalidatePath("/admin/orders");
}

export async function updateCommission(formData: FormData) {
  const { supabase: db } = await requireAdmin();
  await db.from("commission_requests").update({ status: String(formData.get("status")) }).eq("id", String(formData.get("id")));
  revalidatePath("/admin/commissions");
}

export async function signOut() {
  const db = await createClient();
  await db.auth.signOut();
  redirect("/admin/login");
}
