import Image from "next/image";
import { imageUrl } from "@/lib/format";

/** Fills its (position: relative) parent. Falls back to a soft placeholder when there's no photo yet. */
export function ArtImage({
  path,
  alt,
  sizes = "(max-width: 768px) 100vw, 33vw",
  priority,
  className,
}: {
  path: string | null | undefined;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const src = imageUrl(path);
  if (!src) return <div className="placeholder-art" role="img" aria-label={alt || "Image coming soon"} />;
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={className ?? "fill-img"} />;
}
