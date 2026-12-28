import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { LsfSign } from "@/data/lsfCatalog";
import type { LsfNewSign } from "@/data/lsfNewSigns";

export type LsfCatalogSign = LsfSign & {
  collection: "base" | "nouveaux";
  themeSlug: LsfNewSign["themeSlug"];
};

/** Fiches LSF : la base ne renvoie que ce que le compte a le droit de lire. */
export async function fetchLsfSigns(): Promise<LsfCatalogSign[]> {
  const { data, error } = await supabase
    .from("lsf_signs")
    .select("key, collection, theme_slug, label, gesture, emoji, image_data")
    .order("position");
  if (error) throw error;
  return (data ?? []).map((row) => ({
    key: row.key,
    collection: row.collection as LsfCatalogSign["collection"],
    themeSlug: row.theme_slug as LsfCatalogSign["themeSlug"],
    label: row.label,
    gesture: row.gesture,
    emoji: row.emoji,
    image: row.image_data,
  }));
}

const NONE: LsfCatalogSign[] = [];

export function useLsfSigns() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["lsf-signs", user?.id],
    queryFn: fetchLsfSigns,
    enabled: !!user,
    staleTime: 10 * 60_000,
  });
  return {
    signs: query.data ?? NONE,
    isLoading: query.isLoading,
    isError: query.isError,
    retry: () => void query.refetch(),
  };
}
