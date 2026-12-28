import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { isSpaceActive, loadSpaces } from "@/lib/spaces";
import { feelingLabel } from "@/lib/personalContext";
import { readWellbeing, type WellbeingPrefs } from "@/lib/health";
import { shiftDay } from "@/lib/organisation";
import { emitBrainState } from "@/lib/pulseBus";
import type { BrainState } from "@/hooks/usePulseState";

const MOI_SKIPPED = { data: [] as never[], error: null };
const localDay = (iso: string) => format(new Date(iso), "yyyy-MM-dd");

async function fetchWellbeing(uid: string, today: string) {
  await loadSpaces();
  // Espace « Moi » masqué : ni ressentis ni habitudes ne sont lus.
  const moi = isSpaceActive("moi");
  const since = shiftDay(today, -29);
  const sinceAt = new Date(`${since}T00:00:00`).toISOString();

  const [profile, energy, checkins, moods, planner] = await Promise.all([
    supabase.from("profiles").select("personalization_prefs").eq("user_id", uid).maybeSingle(),
    supabase.from("pulse_daily_states").select("day, state").eq("user_id", uid).gte("day", since).order("day"),
    moi ? supabase.from("emotion_checkins").select("emotion, created_at").eq("user_id", uid).gte("created_at", sinceAt).order("created_at", { ascending: false }).limit(500) : MOI_SKIPPED,
    moi ? supabase.from("mood_responses").select("mood, response_date").eq("user_id", uid).gte("response_date", since) : MOI_SKIPPED,
    moi ? supabase.from("daily_planner").select("day, mood").eq("user_id", uid).gte("day", since) : MOI_SKIPPED,
  ]);
  const failed = [profile, energy, checkins, moods, planner].find((r) => r.error);
  if (failed) throw failed.error;
  const prefs = readWellbeing(profile.data?.personalization_prefs);

  let habits: { day: string; name: string }[] = [];
  if (moi && prefs.showHabits) {
    const [list, checks] = await Promise.all([
      supabase.from("habits").select("id, name").eq("user_id", uid).eq("archived", false),
      supabase.from("habit_checks").select("habit_id, day").eq("user_id", uid).gte("day", since).limit(1000),
    ]);
    if (list.error || checks.error) throw list.error ?? checks.error;
    const names = new Map((list.data ?? []).map((h) => [h.id, h.name]));
    habits = (checks.data ?? []).flatMap((c) => (names.has(c.habit_id) ? [{ day: c.day, name: names.get(c.habit_id)! }] : []));
  }

  return {
    moi,
    prefs,
    habits,
    energy: (energy.data ?? []) as { day: string; state: string }[],
    feelings: [
      ...(checkins.data ?? []).map((c) => ({ day: localDay(c.created_at), label: feelingLabel(c.emotion) })),
      ...(moods.data ?? []).map((m) => ({ day: m.response_date, label: feelingLabel(m.mood) })),
      ...(planner.data ?? []).flatMap((p) => (p.mood ? [{ day: p.day, label: p.mood as string }] : [])),
    ],
  };
}

export function useWellbeing(uid: string | undefined, today: string) {
  const client = useQueryClient();
  const key = ["wellbeing", uid, today];
  const query = useQuery({
    queryKey: key,
    queryFn: () => fetchWellbeing(uid!, today),
    enabled: !!uid,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
  });

  /** Relit le profil avant d'écrire : les autres préférences du compte sont conservées. */
  const savePrefs = useMutation({
    mutationFn: async (change: (current: WellbeingPrefs) => WellbeingPrefs) => {
      const { data, error } = await supabase.from("profiles").select("personalization_prefs").eq("user_id", uid!).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Profil introuvable");
      const previous = data.personalization_prefs && typeof data.personalization_prefs === "object"
        ? (data.personalization_prefs as Record<string, unknown>) : {};
      const next = { ...previous, wellbeing: change(readWellbeing(previous)) };
      const saved = await supabase.from("profiles").update({ personalization_prefs: next }).eq("user_id", uid!).select("user_id");
      if (saved.error) throw saved.error;
      if (!saved.data?.length) throw new Error("Rien n'a été enregistré");
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });

  /** Même ligne par jour que « Aujourd'hui » : aucune seconde saisie de l'énergie. */
  const saveEnergy = useMutation({
    mutationFn: async ({ day, state }: { day: string; state: BrainState }) => {
      const { error } = await supabase.from("pulse_daily_states").upsert({ user_id: uid!, day, state }, { onConflict: "user_id,day" });
      if (error) throw error;
      if (day === today) emitBrainState(state);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });

  return { ...query, savePrefs, saveEnergy };
}
