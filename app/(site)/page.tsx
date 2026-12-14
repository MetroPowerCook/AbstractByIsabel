import Link from "next/link";
import { ArtCard } from "@/components/ArtCard";
import { ArtImage } from "@/components/ArtImage";
import { coverImage, formatPrice, metaLine, priceLabel } from "@/lib/format";
import { getFeatured, listArtworks, listSeries } from "@/lib/queries";
import { site } from "@/lib/site";
import { Icon } from "@/components/Icons";

export const revalidate = 60;

export default async function HomePage() {
  const [featured, works, series] = await Promise.all([getFeatured(), listArtworks(), listSeries()]);
  const hero = featured ?? works[0] ?? null;
  const heroCover = hero ? coverImage(hero) : null;
  const shopWorks = works.slice(0, 6);

  // Series tiles: count + a cover from the newest piece in each
  const seriesTiles = series
    .map((s) => {
      const inSeries = works.filter((w) => w.series_id === s.id);
      return { ...s, count: inSeries.length, cover: inSeries[0] ? coverImage(inSeries[0]) : null };
    })
    .filter((s) => s.count > 0);

  // Prints: cheapest price per size across all works
  const printFrom = new Map<string, number>();
  works.forEach((w) =>
    w.sell_prints &&
    w.print_variants?.forEach((p) => {
      const cur = printFrom.get(p.size_label);
      if (cur == null || p.price_cents < cur) printFrom.set(p.size_label, p.price_cents);
    })
  );
  const printRows = [...printFrom.entries()].slice(0, 4);
  const printWorks = works.filter((w) => w.sell_prints && w.print_variants?.length).slice(0, 2);

  return (
    <>
      {/* Hero */}
      <section className="container hero split">
        <div className="hero-copy">
          <p className="eyebrow">{site.heroEyebrow}</p>
          <h1 className="display">
            {site.heroTitle.before}
            <em>{site.heroTitle.em}</em>
            {site.heroTitle.after}
          </h1>
          <p className="lead" style={{ maxWidth: 480 }}>
            {site.heroText}
          </p>
          <div className="row" style={{ gap: 12 }}>
            <Link href="/shop" className="btn btn-primary">
              Shop available work <span className="arrow"><Icon name="arrow" size={18} /></span>
            </Link>
          </div>
        </div>
        <figure>
          <Link href={hero ? `/art/${hero.slug}` : "/shop"} aria-label={hero ? `View ${hero.title}` : "Shop"}>
            <div className="hero-art">
              <ArtImage path={heroCover?.storage_path} alt={heroCover?.alt || hero?.title || "Featured painting"} sizes="(max-width: 768px) 100vw, 50vw" priority />
            </div>
          </Link>
          {hero && (
            <figcaption className="caption">
              <span>
                <em>{hero.title}</em> — {metaLine(hero)}
              </span>
              <span>{priceLabel(hero)}</span>
            </figcaption>
          )}
        </figure>
      </section>

      {/* Shop */}
      <section id="shop" className="container section stack" style={{ gap: 40, paddingBottom: 40 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 24 }}>
          <div className="stack" style={{ gap: 10 }}>
            <p className="eyebrow">The collection</p>
            <h2 className="h2">Available work</h2>
          </div>
          <nav aria-label="Filter artwork" className="row" style={{ gap: 8 }}>
            <Link href="/shop" className="chip" aria-current="true">All</Link>
            <Link href="/shop?filter=originals" className="chip">Originals</Link>
            <Link href="/shop?filter=prints" className="chip">Prints</Link>
            <Link href="/shop?filter=sold" className="chip">Sold</Link>
          </nav>
        </div>
        {shopWorks.length ? (
          <div className="grid-art">
            {shopWorks.map((a) => (
              <ArtCard key={a.id} art={a} />
            ))}
          </div>
        ) : (
          <p className="lead">New work is on the way. Join the list below to see it first.</p>
        )}
        {works.length > 6 && (
          <div className="row" style={{ justifyContent: "center", paddingTop: 16 }}>
            <Link href="/shop" className="btn">View all works <span className="arrow"><Icon name="arrow" size={18} /></span></Link>
          </div>
        )}
      </section>

      {/* Series */}
      {seriesTiles.length > 0 && (
        <section id="series" className="container section stack" style={{ gap: 40, paddingTop: 80, paddingBottom: 80 }}>
          <h2 className="h2" style={{ fontSize: "clamp(36px, 3.6vw, 48px)" }}>Explore by series</h2>
          <div className="grid-3">
            {seriesTiles.map((s) => (
              <Link key={s.id} href={`/shop?series=${s.slug}`} className="series-tile">
                {s.cover && <ArtImage path={s.cover.storage_path} alt="" sizes="(max-width: 768px) 100vw, 33vw" />}
                <span className="serif" style={{ fontSize: 34, lineHeight: 1.1 }}>{s.name}</span>
                <span style={{ fontSize: 14, marginTop: 6 }}>{s.count} {s.count === 1 ? "work" : "works"}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Prints */}
      <section id="prints" className="band">
        <div className="container section split">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 20, flexBasis: 460 }}>
            <div className="print-frame framed">
              <div><ArtImage path={printWorks[0] ? coverImage(printWorks[0])?.storage_path : null} alt="Framed print example" sizes="25vw" /></div>
            </div>
            <div className="print-frame floating">
              <div><ArtImage path={printWorks[1] ? coverImage(printWorks[1])?.storage_path : null} alt="Unframed print example" sizes="25vw" /></div>
            </div>
          </div>
          <div className="stack" style={{ gap: 20 }}>
            <p className="eyebrow">Fine art prints</p>
            <h2 className="h2" style={{ fontSize: "clamp(36px, 3.6vw, 52px)" }}>Bring the work home at any size.</h2>
            <p className="body" style={{ fontSize: 17 }}>
              Archival giclée prints on museum-grade cotton paper, signed and numbered in limited editions of {site.printEdition}.
            </p>
            {printRows.length > 0 && (
              <ul className="price-list">
                {printRows.map(([size, cents]) => (
                  <li key={size}><span>{size}</span><span>from {formatPrice(cents)}</span></li>
                ))}
              </ul>
            )}
            <Link href="/shop?filter=prints" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Shop prints <span className="arrow"><Icon name="arrow" size={18} /></span></Link>
          </div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="container section split" style={{ gap: 64, paddingTop: 112, paddingBottom: 112 }}>
        <div className="portrait" style={{ flexBasis: 380 }}>
          {/* Replace /public/studio-portrait.jpg with her photo, then swap this text for <Image src="/studio-portrait.jpg" … /> */}
          Studio portrait
        </div>
        <div className="stack" style={{ gap: 24 }}>
          <p className="eyebrow">About the artist</p>
          <blockquote className="quote">{site.aboutQuote}</blockquote>
          <p className="body" style={{ fontSize: 17 }}>{site.aboutShort}</p>
          <div className="stats">
            {site.stats.map((s) => (
              <div key={s.label} className="stack" style={{ gap: 4 }}>
                <span>{s.value}</span>
                <span className="small">{s.label}</span>
              </div>
            ))}
          </div>
          <Link href="/about" className="more-link" style={{ alignSelf: "flex-start" }}>Read her story <span className="arrow"><Icon name="arrow" size={18} /></span></Link>
        </div>
      </section>


    </>
  );
}
