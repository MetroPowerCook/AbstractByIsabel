import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { ArtworkWithRelations, Series } from "./types";

const SELECT = "*, series(id, name, slug), artwork_images(*), print_variants(*)";

export type ShopFilter = "all" | "originals" | "prints" | "sold";

/** Cookie-less anonymous client: public pages see exactly what visitors see and can be cached. */
function createClient() {
  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function configured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** Artworks visible in shop listings: published, not hidden, past their public date. */
export async function listArtworks(opts: { filter?: ShopFilter; seriesId?: string; limit?: number } = {}) {
  if (!configured()) return [] as ArtworkWithRelations[];
  const supabase = createClient();
  let q = supabase
    .from("artworks")
    .select(SELECT)
    .eq("published", true)
    .eq("hidden", false)
    .lte("public_at", new Date().toISOString())
    .order("featured", { ascending: false })
    .order("public_at", { ascending: false });

  if (opts.filter === "originals") q = q.in("status", ["available", "reserved"]).not("price_cents", "is", null);
  if (opts.filter === "prints") q = q.eq("sell_prints", true);
  if (opts.filter === "sold") q = q.eq("status", "sold");
  if (opts.seriesId) q = q.eq("series_id", opts.seriesId);
  if (opts.limit) q = q.limit(opts.limit);

  const { data, error } = await q;
  if (error) {
    console.error("listArtworks", error.message);
    return [];
  }
  const rows = (data ?? []) as ArtworkWithRelations[];
  // "prints" filter: only those that actually have print sizes
  return opts.filter === "prints" ? rows.filter((a) => a.print_variants?.length) : rows;
}

export async function getFeatured() {
  if (!configured()) return null;
  const supabase = createClient();
  const { data } = await supabase
    .from("artworks")
    .select(SELECT)
    .eq("published", true)
    .eq("hidden", false)
    .eq("featured", true)
    .lte("public_at", new Date().toISOString())
    .order("public_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as ArtworkWithRelations | null) ?? null;
}

/** A single artwork page. Works for hidden / early-access pieces too (direct link). */
export async function getArtworkBySlug(slug: string) {
  if (!configured()) return null;
  const supabase = createClient();
  const { data } = await supabase.from("artworks").select(SELECT).eq("slug", slug).eq("published", true).maybeSingle();
  return (data as ArtworkWithRelations | null) ?? null;
}

export async function listSeries() {
  if (!configured()) return [] as Series[];
  const supabase = createClient();
  const { data } = await supabase.from("series").select("*").order("sort");
  return (data ?? []) as Series[];
}

export async function getSeriesBySlug(slug: string) {
  if (!configured()) return null;
  const supabase = createClient();
  const { data } = await supabase.from("series").select("*").eq("slug", slug).maybeSingle();
  return (data as Series | null) ?? null;
}
