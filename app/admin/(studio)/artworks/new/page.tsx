import { ArtworkForm } from "@/components/admin/ArtworkForm";
import { getAdmin } from "@/lib/supabase/server";
import type { Series } from "@/lib/types";

export default async function NewArtworkPage() {
  const { supabase } = (await getAdmin())!;
  const { data: series } = await supabase.from("series").select("*").order("sort");
  return <ArtworkForm series={(series ?? []) as Series[]} />;
}
