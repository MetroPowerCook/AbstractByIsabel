"use client";

import { useTransition } from "react";
import { deleteArtwork } from "@/app/admin/actions";
import { Icon } from "@/components/Icons";

export function DeleteArtworkButton({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="round-btn danger"
      aria-label={`Delete ${title}`}
      title="Delete"
      disabled={pending}
      onClick={() => {
        if (window.confirm(`Delete “${title}” permanently? This also removes its photos.`)) start(() => deleteArtwork(id));
      }}
    >
      <Icon name="trash" size={16} />
    </button>
  );
}
