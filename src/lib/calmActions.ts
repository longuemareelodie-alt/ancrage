import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type MicroAction = {
  emoji: string;
  title: string;
  duration: string;
  steps: string[];
  why: string;
};

/**
 * Exercices calmants : réservés à l'accès complet, donc lus dans la base et
 * jamais livrés dans l'appli. Indexés par « humeur:variante ».
 */
export async function fetchCalmActions(): Promise<Record<string, MicroAction>> {
  const { data, error } = await supabase
    .from("calm_micro_actions")
    .select("mood, variant, emoji, title, duration, steps, why");
  if (error) throw error;
  const out: Record<string, MicroAction> = {};
  for (const { mood, variant, steps, ...action } of data ?? []) {
    out[`${mood}:${variant}`] = { ...action, steps: steps as string[] };
  }
  return out;
}

export function useCalmActions() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["calm-micro-actions", user?.id],
    queryFn: fetchCalmActions,
    enabled: !!user,
    staleTime: 10 * 60_000,
  });
}
