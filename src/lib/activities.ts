import { supabase } from "@/integrations/supabase/client";
import type { Activity, AgeRange, Difficulty, TroubleTag } from "@/data/activitiesCatalog";

/**
 * Activités « Activités & lien ». Le contenu est protégé côté base : un compte
 * sans accès complet ne reçoit que l'activité gratuite, quel que soit l'écran.
 */
export async function fetchActivities(): Promise<Activity[]> {
  const { data, error } = await supabase
    .from("child_activities")
    .select("id, age, troubles, title, goal, material, steps, duration, difficulty, is_free")
    .order("position", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    isFree: r.is_free,
    age: r.age as AgeRange,
    troubles: r.troubles as TroubleTag[],
    title: r.title,
    goal: r.goal,
    material: r.material,
    steps: r.steps,
    duration: r.duration,
    difficulty: r.difficulty as Difficulty,
  }));
}
