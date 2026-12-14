"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { createSeries, deleteArtwork, saveArtwork, type ArtworkPayload } from "@/app/admin/actions";
import { ArrowIcon, Icon, UploadIcon, XIcon } from "@/components/Icons";
import { centsToDollars, dollarsToCents, formatPrice, imageUrl, slugify, sortedImages } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { ArtworkStatus, ArtworkWithRelations, Series } from "@/lib/types";

type Img = { key: string; storage_path: string; preview: string; alt: string; label: string; uploading: boolean; error?: string };
type Variant = ArtworkPayload["variants"][number] & { key: string };

const VIEW_LABELS = ["Full painting", "Detail close-up", "Side edge", "In a room", "Framed", "Other"];
const STATUSES: { value: ArtworkStatus; label: string }[] = [
  { value: "available", label: "Available" },
  { value: "reserved", label: "Reserved" },
  { value: "sold", label: "Sold" },
  { value: "not_for_sale", label: "Not for sale" },
];
const DEFAULT_VARIANTS = [
  { size_label: "8 × 10 in", edition_size: "50", price: "", stock: "50" },
  { size_label: "16 × 20 in", edition_size: "50", price: "", stock: "50" },
  { size_label: "24 × 30 in", edition_size: "25", price: "", stock: "25" },
];

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2));

export function ArtworkForm({ series: initialSeries, artwork }: { series: Series[]; artwork?: ArtworkWithRelations }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  const [series, setSeries] = useState(initialSeries);
  const [title, setTitle] = useState(artwork?.title ?? "");
  const [seriesId, setSeriesId] = useState(artwork?.series_id ?? "");
  const [year, setYear] = useState(artwork?.year?.toString() ?? new Date().getFullYear().toString());
  const [medium, setMedium] = useState(artwork?.medium ?? "");
  const [width, setWidth] = useState(artwork?.width?.toString() ?? "");
  const [height, setHeight] = useState(artwork?.height?.toString() ?? "");
  const [depth, setDepth] = useState(artwork?.depth?.toString() ?? "");
  const [unit, setUnit] = useState<"in" | "cm">(artwork?.unit ?? "in");
  const [description, setDescription] = useState(artwork?.description ?? "");
  const [tags, setTags] = useState<string[]>(artwork?.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const [price, setPrice] = useState(centsToDollars(artwork?.price_cents));
  const [status, setStatus] = useState<ArtworkStatus>(artwork?.status ?? "available");
  const [sellPrints, setSellPrints] = useState(artwork?.sell_prints ?? false);
  const [variants, setVariants] = useState<Variant[]>(() => {
    const existing = [...(artwork?.print_variants ?? [])].sort((a, b) => a.sort - b.sort);
    const rows = existing.length
      ? existing.map((v) => ({ id: v.id, size_label: v.size_label, edition_size: v.edition_size?.toString() ?? "", price: centsToDollars(v.price_cents), stock: v.stock.toString() }))
      : DEFAULT_VARIANTS;
    return rows.map((r) => ({ ...r, key: uid() }));
  });
  const [weight, setWeight] = useState(artwork?.packed_weight_lb?.toString() ?? "");
  const [shipsIn, setShipsIn] = useState(artwork?.ships_in ?? "5–7 business days");
  const [featured, setFeatured] = useState(artwork?.featured ?? false);
  const [hidden, setHidden] = useState(artwork?.hidden ?? false);
  const [emailFirst, setEmailFirst] = useState(artwork?.email_subscribers_first ?? false);
  const [images, setImages] = useState<Img[]>(() =>
    sortedImages(artwork?.artwork_images).map((i) => ({
      key: i.id,
      storage_path: i.storage_path,
      preview: imageUrl(i.storage_path) ?? "",
      alt: i.alt ?? "",
      label: i.label ?? "",
      uploading: false,
    }))
  );
  const [dragOver, setDragOver] = useState(false);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [note, setNote] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [newSeries, setNewSeries] = useState<string | null>(null);

  const published = artwork?.published ?? false;
  const alreadyNotified = Boolean(artwork?.subscribers_notified_at);
  const uploading = images.some((i) => i.uploading);

  // ---------- images ----------
  async function addFiles(files: FileList | File[]) {
    const list = Array.from(files).filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type));
    if (!list.length) {
      setNote({ kind: "err", text: "Please upload JPG, PNG or WebP images." });
      return;
    }
    const startIndex = images.length;
    const added: Img[] = list.map((f, i) => ({
      key: uid(),
      storage_path: "",
      preview: URL.createObjectURL(f),
      alt: "",
      label: VIEW_LABELS[Math.min(startIndex + i, 3)],
      uploading: true,
    }));
    setImages((prev) => [...prev, ...added]);

    await Promise.all(
      list.map(async (file, i) => {
        const img = added[i];
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `artworks/${img.key}.${ext}`;
        const { error } = await supabase.storage.from("artwork-images").upload(path, file, { cacheControl: "31536000", contentType: file.type, upsert: false });
        setImages((prev) =>
          prev.map((p) => (p.key === img.key ? { ...p, uploading: false, storage_path: error ? "" : path, error: error?.message } : p))
        );
      })
    );
  }

  function updateImage(key: string, patch: Partial<Img>) {
    setImages((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  }
  function removeImage(key: string) {
    setImages((prev) => prev.filter((p) => p.key !== key));
  }
  function moveImage(key: string, dir: -1 | 1) {
    setImages((prev) => {
      const i = prev.findIndex((p) => p.key === key);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }
  function dropOnImage(targetKey: string) {
    if (!dragKey || dragKey === targetKey) return;
    setImages((prev) => {
      const from = prev.findIndex((p) => p.key === dragKey);
      const to = prev.findIndex((p) => p.key === targetKey);
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setDragKey(null);
  }

  // ---------- tags / series / variants ----------
  function addTag() {
    const t = tagDraft.trim().replace(/,$/, "");
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagDraft("");
  }
  async function saveNewSeries() {
    if (!newSeries?.trim()) return setNewSeries(null);
    const created = await createSeries(newSeries);
    if (created) {
      setSeries((s) => [...s, { id: created.id, name: created.name, slug: slugify(created.name), description: null, sort: 99 }]);
      setSeriesId(created.id);
    }
    setNewSeries(null);
  }
  function updateVariant(key: string, patch: Partial<Variant>) {
    setVariants((prev) => prev.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  }

  // ---------- checklist ----------
  const hasPrice = dollarsToCents(price) != null || status !== "available" || (sellPrints && variants.some((v) => v.price));
  const checks = [
    { label: "At least one image", ok: images.some((i) => i.storage_path) },
    { label: "Image description on the cover", ok: Boolean(images[0]?.alt.trim()) },
    { label: "Title", ok: Boolean(title.trim()) },
    { label: "Price set", ok: hasPrice },
    { label: "Dimensions & medium", ok: Boolean(width && height && medium.trim()) },
    { label: "The story behind it", ok: description.trim().length > 20 },
  ];

  // ---------- save ----------
  function submit(publish: boolean) {
    if (uploading) {
      setNote({ kind: "err", text: "Wait for images to finish uploading." });
      return;
    }
    setNote(null);
    const payload: ArtworkPayload = {
      id: artwork?.id,
      title,
      series_id: seriesId || null,
      year,
      medium,
      width,
      height,
      depth,
      unit,
      description,
      tags,
      price,
      status,
      sell_prints: sellPrints,
      variants: variants.map(({ key: _k, ...v }) => v),
      packed_weight_lb: weight,
      ships_in: shipsIn,
      featured,
      hidden,
      email_subscribers_first: emailFirst,
      images: images.filter((i) => i.storage_path).map((i) => ({ storage_path: i.storage_path, alt: i.alt, label: i.label })),
      publish,
    };
    startTransition(async () => {
      const res = await saveArtwork(payload);
      if (!res.ok) {
        setNote({ kind: "err", text: res.error });
        return;
      }
      const msg = publish
        ? res.notified
          ? `Published — emailed ${res.notified} subscribers. It appears in the shop in 48 hours.`
          : "Published — it's live on the site."
        : "Draft saved.";
      setNote({ kind: "ok", text: msg });
      if (!artwork) router.replace(`/admin/artworks/${res.id}`);
      else router.refresh();
    });
  }

  function onDelete() {
    if (!artwork) return;
    if (!window.confirm(`Delete “${artwork.title}” permanently? This also removes its photos.`)) return;
    startTransition(() => deleteArtwork(artwork.id));
  }

  const slug = artwork?.published ? artwork.slug : slugify(title);
  const previewPrice =
    status === "sold" ? "Sold" : status === "not_for_sale" ? "Not for sale" : dollarsToCents(price) != null ? formatPrice(dollarsToCents(price)) : "—";
  const cover = images[0];

  return (
    <>
      {/* Header */}
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
        <div className="stack" style={{ gap: 6 }}>
          <span className="small">
            <Link href="/admin/artworks" style={{ color: "var(--muted)" }}>Artworks</Link> / {artwork ? "Edit" : "New"}
          </span>
          <h1 className="display" style={{ fontSize: 44 }}>{artwork ? artwork.title : "Add new artwork"}</h1>
        </div>
        <div className="row" style={{ gap: 10, alignItems: "center" }}>
          {artwork && (
            <button type="button" className="btn btn-danger btn-sm" onClick={onDelete} disabled={pending}><Icon name="trash" size={14} /> Delete</button>
          )}
          <button type="button" className="btn" onClick={() => submit(false)} disabled={pending}>
            {published ? "Unpublish & save" : "Save draft"}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => submit(true)} disabled={pending || uploading}>
            {pending ? "Saving…" : published ? "Update" : "Publish"}
          </button>
        </div>
      </div>
      {note && (
        <p role={note.kind === "err" ? "alert" : "status"} className={`notice ${note.kind === "err" ? "notice-err" : "notice-ok"}`} style={{ margin: 0 }}>
          {note.text}
          {note.kind === "ok" && artwork?.published && (
            <> · <Link href={`/art/${artwork.slug}`} target="_blank">View on site</Link></>
          )}
        </p>
      )}

      <div className="admin-cols">
        <div className="form-col">
          {/* Images */}
          <section aria-labelledby="h-images" className="panel">
            <div className="stack" style={{ gap: 4 }}>
              <h2 id="h-images">Images</h2>
              <p className="hint" style={{ margin: 0 }}>The first image is the cover. Drag tiles or use the arrows to reorder. JPG, PNG or WebP, ideally 2000px+ on the long edge.</p>
            </div>
            <label
              htmlFor="upload"
              className={`dropzone${dragOver ? " drag" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
              }}
            >
              <UploadIcon />
              <span style={{ fontSize: 15, fontWeight: 500 }}>Drop photos here or click to upload</span>
              <span className="hint">Full painting, close-up detail, side edge, in a room</span>
            </label>
            <input
              ref={fileInput}
              id="upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            {images.length > 0 && (
              <div className="img-grid">
                {images.map((img, idx) => (
                  <div
                    key={img.key}
                    className={`img-tile${dragKey === img.key ? " dragging" : ""}`}
                    draggable
                    onDragStart={() => setDragKey(img.key)}
                    onDragEnd={() => setDragKey(null)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      dropOnImage(img.key);
                    }}
                  >
                    <div className="ph">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {img.preview && <img src={img.preview} alt="" />}
                      {idx === 0 && <span className="badge" style={{ top: 8, left: 8, fontSize: 11, padding: "4px 10px" }}>Cover</span>}
                      {img.uploading && (
                        <span className="badge" style={{ top: "auto", bottom: 8, left: 8, fontSize: 11 }}>Uploading…</span>
                      )}
                      <div className="img-tools">
                        <button type="button" className="icon-btn" aria-label="Move earlier" onClick={() => moveImage(img.key, -1)} disabled={idx === 0}><ArrowIcon dir="left" /></button>
                        <button type="button" className="icon-btn" aria-label="Move later" onClick={() => moveImage(img.key, 1)} disabled={idx === images.length - 1}><ArrowIcon dir="right" /></button>
                        <button type="button" className="icon-btn" aria-label={`Remove image ${idx + 1}`} onClick={() => removeImage(img.key)}><XIcon /></button>
                      </div>
                    </div>
                    {img.error && <span className="hint" style={{ color: "var(--danger)" }}>Upload failed: {img.error}</span>}
                    <label className="sr-only" htmlFor={`lbl-${img.key}`}>View for image {idx + 1}</label>
                    <select id={`lbl-${img.key}`} className="select" style={{ minHeight: 40, fontSize: 13 }} value={img.label} onChange={(e) => updateImage(img.key, { label: e.target.value })}>
                      <option value="">View…</option>
                      {VIEW_LABELS.map((l) => (<option key={l}>{l}</option>))}
                    </select>
                    <label className="sr-only" htmlFor={`alt-${img.key}`}>Image description for image {idx + 1}</label>
                    <textarea
                      id={`alt-${img.key}`}
                      className="textarea"
                      rows={2}
                      style={{ minHeight: 64, fontSize: 13, padding: "8px 12px" }}
                      placeholder="Image description (alt text)"
                      value={img.alt}
                      onChange={(e) => updateImage(img.key, { alt: e.target.value })}
                    />
                  </div>
                ))}
              </div>
            )}
            <p className="hint" style={{ margin: 0 }}>
              <strong>Image description (alt text)</strong> is read aloud by screen readers and helps Google Images. One plain sentence about what&apos;s visible — e.g. “Horizontal bands of sand, pale sea-green and deep blue suggesting a shoreline at dusk.”
            </p>
          </section>

          {/* Details */}
          <section aria-labelledby="h-details" className="panel">
            <h2 id="h-details">Artwork details</h2>
            <div className="field">
              <label htmlFor="title" className="label">Title</label>
              <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="form-row">
              <div className="field">
                <label htmlFor="series" className="label">Series / collection</label>
                {newSeries === null ? (
                  <select
                    id="series"
                    className="select"
                    value={seriesId}
                    onChange={(e) => (e.target.value === "__new" ? setNewSeries("") : setSeriesId(e.target.value))}
                  >
                    <option value="">No series</option>
                    {series.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
                    <option value="__new">+ New series…</option>
                  </select>
                ) : (
                  <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                    <input
                      id="series"
                      className="input"
                      autoFocus
                      placeholder="Series name"
                      value={newSeries}
                      onChange={(e) => setNewSeries(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), saveNewSeries())}
                    />
                    <button type="button" className="btn btn-sm" onClick={saveNewSeries}>Add</button>
                  </div>
                )}
              </div>
              <div className="field">
                <label htmlFor="year" className="label">Year</label>
                <input id="year" className="input" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="medium" className="label">Medium</label>
                <input id="medium" className="input" placeholder="Oil on linen" value={medium} onChange={(e) => setMedium(e.target.value)} />
              </div>
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="label" style={{ padding: 0, marginBottom: 8 }}>Dimensions</legend>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 12 }}>
                {[
                  ["Width", width, setWidth],
                  ["Height", height, setHeight],
                  ["Depth", depth, setDepth],
                ].map(([label, value, set]) => (
                  <label key={label as string} className="field hint">
                    {label as string}
                    <input className="input" inputMode="decimal" value={value as string} onChange={(e) => (set as (v: string) => void)(e.target.value)} />
                  </label>
                ))}
                <label className="field hint">
                  Unit
                  <select className="select" value={unit} onChange={(e) => setUnit(e.target.value as "in" | "cm")}>
                    <option value="in">in</option>
                    <option value="cm">cm</option>
                  </select>
                </label>
              </div>
            </fieldset>
            <div className="field">
              <label htmlFor="story" className="label">Description — the story behind the piece</label>
              <textarea
                id="story"
                className="textarea"
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Where the idea came from, the place or moment it captures, what you hope a collector feels living with it…"
              />
            </div>
            <div className="field">
              <label htmlFor="tag" className="label">Tags</label>
              <div className="row" style={{ gap: 8, alignItems: "center" }}>
                {tags.map((t) => (
                  <span key={t} className="tag">
                    {t}
                    <button type="button" aria-label={`Remove tag ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))}>×</button>
                  </span>
                ))}
                <input
                  id="tag"
                  className="input input-pill"
                  style={{ width: 180, minHeight: 36, fontSize: 13 }}
                  placeholder="Add tag + Enter"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  onBlur={addTag}
                />
              </div>
            </div>
          </section>

          {/* Pricing */}
          <section aria-labelledby="h-pricing" className="panel">
            <h2 id="h-pricing">Original — pricing &amp; status</h2>
            <div className="form-row">
              <div className="field">
                <label htmlFor="price" className="label">Price (USD)</label>
                <input id="price" className="input" inputMode="decimal" placeholder="0.00" value={price} onChange={(e) => setPrice(e.target.value)} />
              </div>
              <div className="field">
                <span className="label" id="status-label">Status</span>
                <div role="radiogroup" aria-labelledby="status-label" className="segmented">
                  {STATUSES.map((s) => (
                    <button key={s.value} type="button" role="radio" aria-checked={status === s.value} onClick={() => setStatus(s.value)}>
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {status === "reserved" && <p className="hint" style={{ margin: 0 }}>Reserved pieces can&apos;t be bought online. The site also reserves a piece automatically while a buyer is at checkout.</p>}
          </section>

          {/* Prints */}
          <section aria-labelledby="h-prints" className="panel">
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "nowrap" }}>
              <div className="stack" style={{ gap: 4 }}>
                <h2 id="h-prints">Sell prints of this piece</h2>
                <p className="hint" style={{ margin: 0 }}>Each size becomes its own option at checkout. Stock goes down automatically with each sale.</p>
              </div>
              <button type="button" role="switch" aria-checked={sellPrints} aria-labelledby="h-prints" className="switch" onClick={() => setSellPrints(!sellPrints)} />
            </div>
            {sellPrints && (
              <div className="stack" style={{ gap: 10 }}>
                <div className="variant-row hint" aria-hidden="true">
                  <span>Size</span><span>Edition size</span><span>Price (USD)</span><span>In stock</span><span />
                </div>
                {variants.map((v, i) => (
                  <div key={v.key} className="variant-row">
                    <input aria-label={`Print ${i + 1} size`} className="input" style={{ minHeight: 44 }} value={v.size_label} onChange={(e) => updateVariant(v.key, { size_label: e.target.value })} />
                    <input aria-label={`Print ${i + 1} edition size`} className="input" style={{ minHeight: 44 }} inputMode="numeric" value={v.edition_size} onChange={(e) => updateVariant(v.key, { edition_size: e.target.value })} />
                    <input aria-label={`Print ${i + 1} price`} className="input" style={{ minHeight: 44 }} inputMode="decimal" placeholder="0.00" value={v.price} onChange={(e) => updateVariant(v.key, { price: e.target.value })} />
                    <input aria-label={`Print ${i + 1} in stock`} className="input" style={{ minHeight: 44 }} inputMode="numeric" value={v.stock} onChange={(e) => updateVariant(v.key, { stock: e.target.value })} />
                    <button type="button" className="icon-btn" style={{ background: "var(--card)" }} aria-label={`Remove print size ${i + 1}`} onClick={() => setVariants(variants.filter((x) => x.key !== v.key))}><XIcon /></button>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-dashed btn-sm"
                  style={{ alignSelf: "flex-start" }}
                  onClick={() => setVariants([...variants, { key: uid(), size_label: "", edition_size: "50", price: "", stock: "50" }])}
                >
                  + Add print size
                </button>
              </div>
            )}
          </section>

          {/* Shipping & search */}
          <section aria-labelledby="h-ship" className="panel">
            <h2 id="h-ship">Shipping &amp; search</h2>
            <div className="form-row">
              <label className="field label">
                Packed weight (lb)
                <input className="input" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
              </label>
              <label className="field label">
                Ships in
                <select className="select" value={shipsIn} onChange={(e) => setShipsIn(e.target.value)}>
                  <option>5–7 business days</option>
                  <option>1–2 weeks</option>
                  <option>2–4 weeks</option>
                  <option>Made to order</option>
                </select>
              </label>
              <label className="field label">
                Page address
                <input className="input" readOnly value={`/art/${slug}`} style={{ color: "var(--muted)", background: "var(--ground)" }} />
              </label>
            </div>
            {published && <p className="hint" style={{ margin: 0 }}>The page address stays the same after publishing so shared links keep working.</p>}
          </section>
        </div>

        {/* Side column */}
        <div className="side-col">
          <section aria-labelledby="h-preview" className="panel" style={{ padding: 24, gap: 14 }}>
            <h2 id="h-preview" className="panel-title">Shop preview</h2>
            <div style={{ background: "var(--card)", borderRadius: 20, padding: 24, position: "relative" }}>
              {status === "sold" && <span className="badge" style={{ top: 12, left: 12 }}>Sold</span>}
              <div style={{ aspectRatio: "4 / 5", borderRadius: 10, overflow: "hidden", boxShadow: "var(--shadow)", background: "#ddd8ce" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {cover?.preview ? <img src={cover.preview} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div className="placeholder-art" />}
              </div>
            </div>
            <div className="card-meta">
              <div className="stack" style={{ gap: 4, minWidth: 0 }}>
                <span className="h3">{title || "Untitled"}</span>
                <span className="small">{[medium, width && height ? `${[width, height, depth].filter(Boolean).join(" × ")} ${unit}` : ""].filter(Boolean).join(" · ")}</span>
              </div>
              <span className="card-price">{previewPrice}</span>
            </div>
          </section>

          <section aria-labelledby="h-vis" className="panel" style={{ padding: 24, gap: 4 }}>
            <h2 id="h-vis" className="panel-title" style={{ marginBottom: 8 }}>Visibility</h2>
            {[
              { id: "featured", label: "Feature on homepage", sub: "Shows in the big hero spot", value: featured, set: setFeatured },
              {
                id: "emailfirst",
                label: "Email subscribers first",
                sub: alreadyNotified ? "Subscribers were already emailed" : "Emails your list on publish; shop listing waits 48 hours",
                value: emailFirst,
                set: setEmailFirst,
                disabled: published,
              },
              { id: "hidden", label: "Hide from shop", sub: "Page works by direct link only", value: hidden, set: setHidden },
            ].map((t) => (
              <div key={t.id} className="toggle-row">
                <span className="stack" style={{ gap: 2 }}>
                  <span id={`t-${t.id}`} style={{ fontSize: 15 }}>{t.label}</span>
                  <span className="hint" style={{ fontSize: 12 }}>{t.sub}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={t.value}
                  aria-labelledby={`t-${t.id}`}
                  className="switch"
                  disabled={t.disabled}
                  onClick={() => t.set(!t.value)}
                  style={t.disabled ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
                />
              </div>
            ))}
          </section>

          <section aria-labelledby="h-check" className="panel" style={{ padding: 24, gap: 12 }}>
            <h2 id="h-check" className="panel-title">Ready to publish?</h2>
            <ul className="checklist">
              {checks.map((c) => (
                <li key={c.label}>
                  <span aria-hidden="true" className={`dot${c.ok ? " ok" : ""}`}>{c.ok ? "✓" : ""}</span>
                  <span>{c.label}</span>
                  <span className="sr-only">{c.ok ? "(done)" : "(missing)"}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
