export type ArtworkStatus = "available" | "reserved" | "sold" | "not_for_sale";

export interface Series {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort: number;
}

export interface ArtworkImage {
  id: string;
  artwork_id: string;
  storage_path: string;
  alt: string | null;
  label: string | null;
  sort: number;
}

export interface PrintVariant {
  id: string;
  artwork_id: string;
  size_label: string;
  edition_size: number | null;
  price_cents: number;
  stock: number;
  sort: number;
}

export interface Artwork {
  id: string;
  slug: string;
  title: string;
  series_id: string | null;
  year: number | null;
  medium: string | null;
  width: number | null;
  height: number | null;
  depth: number | null;
  unit: "in" | "cm";
  description: string | null;
  tags: string[];
  price_cents: number | null;
  status: ArtworkStatus;
  sell_prints: boolean;
  packed_weight_lb: number | null;
  ships_in: string | null;
  featured: boolean;
  hidden: boolean;
  published: boolean;
  published_at: string | null;
  public_at: string | null;
  email_subscribers_first: boolean;
  subscribers_notified_at: string | null;
  reserved_until: string | null;
  created_at: string;
  updated_at: string;
}

export type ArtworkWithRelations = Artwork & {
  series: Pick<Series, "id" | "name" | "slug"> | null;
  artwork_images: ArtworkImage[];
  print_variants: PrintVariant[];
};

export interface CartItem {
  key: string; // "o:<artworkId>" or "p:<variantId>"
  type: "original" | "print";
  artworkId: string;
  variantId?: string;
  slug: string;
  title: string;
  label: string;
  priceCents: number;
  image: string | null;
  quantity: number;
}
