import Link from "next/link";
import { ArtImage } from "@/components/ArtImage";
import { coverImage, priceLabel } from "@/lib/format";
import { getAdmin } from "@/lib/supabase/server";
import type { ArtworkWithRelations } from "@/lib/types";
import { Icon } from "@/components/Icons";
import { DeleteArtworkButton } from "@/components/admin/DeleteArtworkButton";

const STATUS: Record<string, { label: string; cls: string }> = {
  available: { label: "Available", cls: "green" },
  reserved: { label: "Reserved", cls: "blue" },
  sold: { label: "Sold", cls: "dark" },
  not_for_sale: { label: "Not for sale", cls: "" },
};

export default async function ArtworksPage() {
  const { supabase } = (await getAdmin())!;
  const { data } = await supabase
    .from("artworks")
    .select("*, series(id, name, slug), artwork_images(*), print_variants(*)")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as ArtworkWithRelations[];
  const now = Date.now();

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
        <h1 className="display" style={{ fontSize: 44 }}>Artworks</h1>
        <Link href="/admin/artworks/new" className="btn btn-primary"><Icon name="plus" size={14} /> Add new artwork</Link>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr><th style={{ width: 80 }}><span className="sr-only">Image</span></th><th>Title</th><th>Series</th><th>Price</th><th>Status</th><th>Visibility</th><th><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={7} style={{ padding: 40, textAlign: "center" }}>
                <p className="body" style={{ marginBottom: 16 }}>No artworks yet.</p>
                <Link href="/admin/artworks/new" className="btn btn-primary">Add your first painting</Link>
              </td></tr>
            )}
            {rows.map((a) => {
              const cover = coverImage(a);
              const s = STATUS[a.status];
              const early = a.published && a.public_at && new Date(a.public_at).getTime() > now;
              return (
                <tr key={a.id}>
                  <td>
                    <div style={{ position: "relative", width: 56, height: 56, borderRadius: 10, overflow: "hidden", background: "var(--card)" }}>
                      <ArtImage path={cover?.storage_path} alt="" sizes="56px" />
                    </div>
                  </td>
                  <td><Link href={`/admin/artworks/${a.id}`} style={{ fontWeight: 500 }}>{a.title}</Link>{a.featured && <div className="hint">★ Featured</div>}</td>
                  <td>{a.series?.name ?? "—"}</td>
                  <td>{priceLabel(a)}</td>
                  <td><span className={`pill ${s.cls}`}>{s.label}</span></td>
                  <td>
                    {!a.published ? <span className="pill">Draft</span> : a.hidden ? <span className="pill">Hidden</span> : early ? <span className="pill blue">Subscribers only</span> : <span className="pill green">Live</span>}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <div className="row" style={{ gap: 6, flexWrap: "nowrap", justifyContent: "flex-end" }}>
                      <Link href={`/admin/artworks/${a.id}`} className="round-btn" aria-label={`Edit ${a.title}`} title="Edit"><Icon name="edit" size={16} /></Link>
                      {a.published && (
                        <Link href={`/art/${a.slug}`} className="round-btn" target="_blank" aria-label={`View ${a.title} on the site`} title="View on site"><Icon name="eye" size={16} /></Link>
                      )}
                      <DeleteArtworkButton id={a.id} title={a.title} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
