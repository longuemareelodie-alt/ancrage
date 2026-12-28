import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { ParcoursJour } from "@/data/parcoursJours";
import type { ParcoursSemaine } from "@/data/parcoursSemaines";

export interface ParcoursContent {
  semaines: ParcoursSemaine[];
  jours: ParcoursJour[];
  textes: {
    consigne: string;
    pratique: string;
    /** Gabarit contenant « {titre} ». */
    intention: string;
    labels: Record<string, string>;
  };
}

/**
 * Programme de 8 semaines : réservé à l'accès complet, donc lu dans la base et
 * jamais livré dans l'appli. Un compte sans accès ne reçoit aucune ligne.
 */
export async function fetchParcoursContent(): Promise<ParcoursContent> {
  const { data, error } = await supabase.from("parcours_content").select("key, content");
  if (error) throw error;
  const rows = Object.fromEntries((data ?? []).map((r) => [r.key, r.content]));
  if (!rows.semaines || !rows.jours || !rows.textes) throw new Error("parcours_unavailable");
  return rows as unknown as ParcoursContent;
}

export function useParcoursContent() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["parcours-content", user?.id],
    queryFn: fetchParcoursContent,
    enabled: !!user,
    staleTime: 10 * 60_000,
  });
}

export const joursDeLaSemaine = (jours: ParcoursJour[], semaine: number) => jours.filter((j) => j.semaine === semaine);
export const trouverJour = (jours: ParcoursJour[], jour: number) => jours.find((j) => j.jour === jour) ?? null;
export const intentionDuJour = (gabarit: string, titre: string) =>
  gabarit.replace("{titre}", () => titre.charAt(0).toLowerCase() + titre.slice(1));
