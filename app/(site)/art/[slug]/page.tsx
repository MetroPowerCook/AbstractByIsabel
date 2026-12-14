import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArtCard } from "@/components/ArtCard";
import { Gallery } from "@/components/Gallery";
import { PurchasePanel } from "@/components/PurchasePanel";
import { coverImage, dimensions, imageUrl, originalAvailable, sortedImages } from "@/lib/format";
import { getArtworkBySlug, listArtworks } from "@/lib/queries";
import { site } from "@/lib/site";
import { Icon } from "@/components/Icons";

export const revalidate = 30;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const art = await getArtworkBySlug(slug);
  if (!art) return { title: "Not found" };
  const cover = coverImage(art);
  const img = imageUrl(cover?.storage_path);
  return {
    title: art.title,
    description: art.description?.slice(0, 155) || `${art.title} by ${site.artistName}`,
    openGraph: { images: img ? [{ url: img, alt: cover?.alt || art.title }] : [] },
  };
}

export default async function ArtworkPage({ params }: Props) {
  const { slug } = await params;
  const art = await getArtworkBySlug(slug);
  if (!art) notFound();

  const images = sortedImages(art.artwork_images);
  const more = art.series_id
    ? (await listArtworks({ seriesId: art.series_id, limit: 5 })).filter((a) => a.id !== art.id).slice(0, 4)
    : [];
  const size = dimensions(art);
  const prints = [...(art.print_variants ?? [])].sort((a, b) => a.sort - b.sort);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    name: art.title,
    creator: { "@type": "Person", name: site.artistName },
    artMedium: art.medium,
    dateCreated: art.year?.toString(),
    image: images.map((i) => imageUrl(i.storage_path)),
    description: art.description,
    offers:
      art.price_cents != null
        ? {
            "@type": "Offer",
            priceCurrency: "USD",
            price: (art.price_cents / 100).toFixed(2),
            availability: originalAvailable(art) ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
          }
        : undefined,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="container row small" style={{ gap: 8, paddingTop: 24 }}>
        <Link href="/shop" style={{ color: "var(--muted)" }}>Shop</Link>
        {art.series && (
          <>
            <span aria-hidden="true">/</span>
            <Link href={`/shop?series=${art.series.slug}`} style={{ color: "var(--muted)" }}>{art.series.name} series</Link>
          </>
        )}
        <span aria-hidden="true">/</span>
        <span style={{ color: "var(--ink)" }}>{art.title}</span>
      </nav>

      <section className="container product">
        <Gallery images={images} title={art.title} />

        <div className="info">
          <div className="stack" style={{ gap: 10 }}>
            <p className="eyebrow">{[art.series ? `${art.series.name} series` : null, art.year].filter(Boolean).join(" · ")}</p>
            <h1 className="display" style={{ fontSize: "clamp(44px, 4.4vw, 64px)" }}>{art.title}</h1>
          </div>

          <PurchasePanel art={art} prints={prints} cover={coverImage(art)?.storage_path ?? null} />

          {art.description && (
            <div className="body" style={{ whiteSpace: "pre-line" }}>{art.description}</div>
          )}

          <dl className="specs">
            {art.medium && (<div><dt>Medium</dt><dd>{art.medium}</dd></div>)}
            {size && (<div><dt>Size</dt><dd>{size}</dd></div>)}
            {art.year && (<div><dt>Year</dt><dd>{art.year}</dd></div>)}
            {art.ships_in && (<div><dt>Ships in</dt><dd>{art.ships_in}</dd></div>)}
          </dl>

          <div className="accordion" style={{ borderTop: "1px solid var(--line)" }}>
            {site.faq.map((q, i) => (
              <details key={q.title} open={i === 0}>
                <summary>{q.title}</summary>
                <p>{q.body}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {more.length > 0 && art.series && (
        <section className="band">
          <div className="container stack" style={{ gap: 32, paddingTop: 80, paddingBottom: 80 }}>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline", gap: 16 }}>
              <h2 className="h2" style={{ fontSize: "clamp(32px, 3.2vw, 44px)" }}>More from {art.series.name}</h2>
              <Link href={`/shop?series=${art.series.slug}`} className="more-link">View the series <span className="arrow"><Icon name="arrow" size={18} /></span></Link>
            </div>
            <div className="grid-art" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 32 }}>
              {more.map((a) => (
                <ArtCard key={a.id} art={a} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
