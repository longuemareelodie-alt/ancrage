import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  EMPTY_COPILOT_PROFILE,
  readCopilotPreferences,
  type CopilotPreferences,
  type CopilotProfile,
} from "@/lib/copilotProfile";
import { asRecord, updatePrefs } from "@/lib/profilePrefs";
import { isSpaceActive, loadSpaces } from "@/lib/spaces";

/** Le copilote lit et enrichit le profil existant : aucune préférence parallèle. */
export function useCopilotProfile() {
  const { user } = useAuth();
  const uid = user?.id;
  const queryClient = useQueryClient();
  const queryKey = ["copilot-profile", uid] as const;

  const query = useQuery({
    queryKey,
    enabled: !!uid,
    queryFn: async (): Promise<CopilotProfile> => {
      // « Moi » masqué : ses objectifs ne sont pas lus.
      await loadSpaces().catch(() => undefined);
      const [profile, goals] = await Promise.all([
        supabase
          .from("profiles")
          .select("caregiver_role, challenges, organization_goal, personalization_prefs")
          .eq("user_id", uid!)
          .maybeSingle(),
        isSpaceActive("moi")
          ? supabase
            .from("personal_goals")
            .select("title")
            .eq("user_id", uid!)
            .eq("done", false)
            .order("updated_at", { ascending: false })
            .limit(10)
          : Promise.resolve({ data: [] as { title: string }[], error: null }),
      ]);
      if (profile.error) throw profile.error;
      if (goals.error) throw goals.error;
      return {
        caregiverRole: profile.data?.caregiver_role ?? null,
        challenges: profile.data?.challenges ?? [],
        organizationGoals: profile.data?.organization_goal ?? [],
        personalGoals: (goals.data ?? []).map((goal) => goal.title),
        preferences: readCopilotPreferences(profile.data?.personalization_prefs),
        ...(asRecord(asRecord(profile.data?.personalization_prefs).copilot).guidance === "essentiel" ? { compact: true } : {}),
      };
    },
  });

  const mutation = useMutation({
    mutationFn: async (preferences: CopilotPreferences) => {
      await updatePrefs(uid!, (previous) => ({ ...previous, copilot: preferences }));
      return preferences;
    },
    // Affiché tout de suite : deux choix rapprochés partent ainsi l'un avec l'autre.
    onMutate: async (preferences: CopilotPreferences) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<CopilotProfile>(queryKey);
      queryClient.setQueryData<CopilotProfile>(queryKey, (old) => ({
        ...(old ?? EMPTY_COPILOT_PROFILE),
        preferences,
        compact: preferences.guidance === "essentiel",
      }));
      return { previous };
    },
    onError: (_error, _preferences, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
  });

  return {
    profile: query.data ?? EMPTY_COPILOT_PROFILE,
    loading: query.isPending,
    error: query.isError,
    savePreferences: mutation.mutateAsync,
    saving: mutation.isPending,
  };
}
