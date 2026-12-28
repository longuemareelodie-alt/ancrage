import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Step } from "@/data/emotionStyleVariants";

/** Suffixe "_free" : premières consignes affichées ; sans suffixe : la suite. */
export type EmotionStepVariant =
  | "texte"
  | "breathing"
  | "sensory"
  | "texte_free"
  | "breathing_free"
  | "sensory_free";

/**
 * Consignes des exercices émotionnels : réservées à l'accès complet, donc lues
 * dans la base et jamais livrées dans l'appli.
 */
export async function fetchEmotionSteps(): Promise<Record<string, Step[]>> {
  const { data, error } = await supabase.from("emotion_locked_steps").select("copy_key, variant, steps");
  if (error) throw error;
  const out: Record<string, Step[]> = {};
  for (const row of data ?? []) {
    const steps = (row.steps ?? []) as unknown as (string | Step)[];
    out[`${row.copy_key}:${row.variant}`] = steps.map((s) => (typeof s === "string" ? { text: s } : s));
  }
  return out;
}

export function useEmotionSteps() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["emotion-steps", user?.id],
    queryFn: fetchEmotionSteps,
    enabled: !!user,
    staleTime: 10 * 60_000,
    // Hors connexion, échouer tout de suite (avec « Réessayer ») plutôt que charger sans fin.
    networkMode: "always",
    retry: 1,
  });
  return {
    stepsFor: (copyKey: string, variant: EmotionStepVariant): Step[] => query.data?.[`${copyKey}:${variant}`] ?? [],
    isPending: query.isPending,
    isError: query.isError && !query.data,
    refetch: query.refetch,
  };
}
