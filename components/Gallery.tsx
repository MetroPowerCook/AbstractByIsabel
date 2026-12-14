"use client";

import { useState } from "react";
import type { ArtworkImage } from "@/lib/types";
import { ArtImage } from "./ArtImage";

export function Gallery({ images, title }: { images: ArtworkImage[]; title: string }) {
  const [i, setI] = useState(0);
  const current = images[i];

  return (
    <div className="gallery">
      <div className="gallery-main">
        <div className="gallery-main-img">
          <ArtImage path={current?.storage_path} alt={current?.alt || title} sizes="(max-width: 900px) 100vw, 55vw" priority />
        </div>
      </div>
      {images.length > 1 && (
        <div role="group" aria-label="Choose a view" className="thumbs">
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              className="thumb"
              aria-pressed={idx === i}
              aria-label={img.label || `View ${idx + 1}`}
              onClick={() => setI(idx)}
            >
              <span>
                <ArtImage path={img.storage_path} alt="" sizes="120px" />
              </span>
            </button>
          ))}
        </div>
      )}
      {current?.label && <p className="hint" style={{ margin: 0 }}>{current.label}</p>}
    </div>
  );
}
