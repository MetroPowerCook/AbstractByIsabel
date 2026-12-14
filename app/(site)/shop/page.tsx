import Link from "next/link";
import type { Metadata } from "next";
import { ArtCard } from "@/components/ArtCard";
import { getSeriesBySlug, listArtworks, listSeries, type ShopFilter } from "@/lib/queries";

export const revalidate = 60;
export const metadata: Metadata = { title: "Shop" };

const FILTERS: { key: ShopFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "originals", label: "Originals" },
  { key: "prints", label: "Prints" },
  { key: "sold", label: "Sold" },
];

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; series?: string }>;
}) {
  const sp = await searchParams;
  const filter = (FILTERS.find((f) => f.key === sp.filter)?.key ?? "all") as ShopFilter;
  const series = sp.series ? await getSeriesBySlug(sp.series) : null;
  const [works, allSeries] = await Promise.all([
    listArtworks({ filter, seriesId: series?.id }),
    listSeries(),
  ]);

  const href = (f: ShopFilter, s?: string | null) => {
    const p = new URLSearchParams();
    if (f !== "all") p.set("filter", f);
    if (s) p.set("series", s);
    const q = p.toString();
    return q ? `/shop?${q}` : "/shop";
  };

  return (
    <section className="container section stack" style={{ gap: 40, paddingTop: 64 }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 24 }}>
        <div className="stack" style={{ gap: 10 }}>
          <p className="eyebrow">{series ? "Series" : "The collection"}</p>
          <h1 className="h2">{series ? series.name : "Shop all work"}</h1>
          {series?.description && <p className="body">{series.description}</p>}
        </div>
        <nav aria-label="Filter artwork" className="row" style={{ gap: 8 }}>
          {FILTERS.map((f) => (
            <Link key={f.key} href={href(f.key, series?.slug)} className="chip" aria-current={f.key === filter ? "true" : undefined}>
              {f.label}
            </Link>
          ))}
        </nav>
      </div>

      {allSeries.length > 0 && (
        <nav aria-label="Series" className="row" style={{ gap: 8 }}>
          <Link href={href(filter, null)} className="chip" aria-current={!series ? "true" : undefined}>Every series</Link>
          {allSeries.map((s) => (
            <Link key={s.id} href={href(filter, s.slug)} className="chip" aria-current={series?.id === s.id ? "true" : undefined}>
              {s.name}
            </Link>
          ))}
        </nav>
      )}

      {works.length ? (
        <div className="grid-art">
          {works.map((a) => (
            <ArtCard key={a.id} art={a} />
          ))}
        </div>
      ) : (
        <p className="lead">Nothing here yet — check back soon.</p>
      )}
    </section>
  );
}
