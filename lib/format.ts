import type { Artwork, ArtworkImage, ArtworkWithRelations } from "./types";

export function formatPrice(cents: number | null | undefined) {
  if (cents == null) return "Price on request";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function dollarsToCents(value: string): number | null {
  const clean = value.replace(/[^0-9.]/g, "");
  if (!clean) return null;
  const n = Math.round(parseFloat(clean) * 100);
  return Number.isFinite(n) ? n : null;
}

export function centsToDollars(cents: number | null | undefined) {
  return cents == null ? "" : (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
}

export function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "untitled"
  );
}

export function dimensions(a: Pick<Artwork, "width" | "height" | "depth" | "unit">) {
  if (!a.width || !a.height) return null;
  const parts = [a.width, a.height, a.depth].filter((n) => n != null && n !== 0);
  return `${parts.join(" × ")} ${a.unit}`;
}

export function metaLine(a: Pick<Artwork, "medium" | "width" | "height" | "depth" | "unit">) {
  return [a.medium, dimensions(a)].filter(Boolean).join(" · ");
}

export function imageUrl(path: string | null | undefined) {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/artwork-images/${path}`;
}

export function sortedImages(images: ArtworkImage[] | null | undefined) {
  return [...(images ?? [])].sort((a, b) => a.sort - b.sort);
}

export function coverImage(a: Pick<ArtworkWithRelations, "artwork_images">) {
  return sortedImages(a.artwork_images)[0] ?? null;
}

/** Is an original actually purchasable right now? A reservation older than its window counts as available. */
export function originalAvailable(a: Pick<Artwork, "status" | "reserved_until" | "price_cents">) {
  if (a.price_cents == null) return false;
  if (a.status === "available") return true;
  if (a.status === "reserved" && a.reserved_until && new Date(a.reserved_until) < new Date()) return true;
  return false;
}

export function priceLabel(a: ArtworkWithRelations) {
  if (a.status === "sold") return "Sold";
  if (a.status === "not_for_sale") return a.sell_prints && a.print_variants?.length ? `Prints from ${formatPrice(minPrint(a))}` : "Not for sale";
  if (a.status === "reserved" && !originalAvailable(a)) return "Reserved";
  if (a.price_cents != null) return formatPrice(a.price_cents);
  if (a.sell_prints && a.print_variants?.length) return `from ${formatPrice(minPrint(a))}`;
  return "Price on request";
}

function minPrint(a: ArtworkWithRelations) {
  return Math.min(...a.print_variants.map((p) => p.price_cents));
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
