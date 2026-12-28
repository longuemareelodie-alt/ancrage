import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Step } from "@/data/emotionStyleVariants";

export type LockedStepVariant = "texte" | "breathing" | "sensory";

/**
 * Étapes supplémentaires des exercices émotionnels : réservées à l'accès
 * complet, donc lues dans la base et jamais livrées dans l'appli.
 */
export async function fetchEmotionLockedSteps(): Promise<Record<string, Step[]>> {
  const { data, error } = await supabase.from("emotion_locked_steps").select("copy_key, variant, steps");
  if (error) throw error;
  const out: Record<string, Step[]> = {};
  for (const row of data ?? []) {
    const steps = (row.steps ?? []) as unknown as (string | Step)[];
    out[`${row.copy_key}:${row.variant}`] = steps.map((s) => (typeof s === "string" ? { text: s } : s));
  }
  return out;
}

export function useEmotionLockedSteps() {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["emotion-locked-steps", user?.id],
    queryFn: fetchEmotionLockedSteps,
    enabled: !!user,
    staleTime: 10 * 60_000,
  });
  return (copyKey: string, variant: LockedStepVariant): Step[] => data?.[`${copyKey}:${variant}`] ?? [];
}
