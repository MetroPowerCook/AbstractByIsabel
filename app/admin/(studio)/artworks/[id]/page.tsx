import { notFound } from "next/navigation";
import { ArtworkForm } from "@/components/admin/ArtworkForm";
import { getAdmin } from "@/lib/supabase/server";
import type { ArtworkWithRelations, Series } from "@/lib/types";

export default async function EditArtworkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = (await getAdmin())!;
  const [{ data: art }, { data: series }] = await Promise.all([
    supabase.from("artworks").select("*, series(id, name, slug), artwork_images(*), print_variants(*)").eq("id", id).maybeSingle(),
    supabase.from("series").select("*").order("sort"),
  ]);
  if (!art) notFound();
  return <ArtworkForm series={(series ?? []) as Series[]} artwork={art as ArtworkWithRelations} />;
}
