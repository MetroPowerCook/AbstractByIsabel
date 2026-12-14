import Link from "next/link";
import type { ArtworkWithRelations } from "@/lib/types";
import { coverImage, metaLine, originalAvailable, priceLabel } from "@/lib/format";
import { ArtImage } from "./ArtImage";

export function ArtCard({ art }: { art: ArtworkWithRelations }) {
  const cover = coverImage(art);
  const reserved = art.status === "reserved" && !originalAvailable(art);
  return (
    <Link href={`/art/${art.slug}`} className="card">
      <div className="card-frame">
        {art.status === "sold" && <span className="badge">Sold</span>}
        {reserved && <span className="badge">Reserved</span>}
        <div className="card-img">
          <ArtImage path={cover?.storage_path} alt={cover?.alt || art.title} />
        </div>
      </div>
      <div className="card-meta">
        <div className="stack" style={{ gap: 4 }}>
          <span className="h3">{art.title}</span>
          <span className="small">{metaLine(art)}</span>
        </div>
        <span className="card-price">{priceLabel(art)}</span>
      </div>
    </Link>
  );
}
