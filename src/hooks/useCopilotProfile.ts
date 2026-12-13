import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  EMPTY_COPILOT_PROFILE,
  readCopilotPreferences,
  type CopilotPreferences,
  type CopilotProfile,
} from "@/lib/copilotProfile";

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
      const [profile, goals] = await Promise.all([
        supabase
          .from("profiles")
          .select("caregiver_role, challenges, organization_goal, personalization_prefs")
          .eq("user_id", uid!)
          .maybeSingle(),
        supabase
          .from("personal_goals")
          .select("title")
          .eq("user_id", uid!)
          .eq("done", false)
          .order("updated_at", { ascending: false })
          .limit(10),
      ]);
      if (profile.error) throw profile.error;
      if (goals.error) throw goals.error;
      return {
        caregiverRole: profile.data?.caregiver_role ?? null,
        challenges: profile.data?.challenges ?? [],
        organizationGoals: profile.data?.organization_goal ?? [],
        personalGoals: (goals.data ?? []).map((goal) => goal.title),
        preferences: readCopilotPreferences(profile.data?.personalization_prefs),
      };
    },
  });

  const mutation = useMutation({
    mutationFn: async (preferences: CopilotPreferences) => {
      const { data: current, error: readError } = await supabase
        .from("profiles")
        .select("personalization_prefs")
        .eq("user_id", uid!)
        .maybeSingle();
      if (readError) throw readError;
      const previous = current?.personalization_prefs && typeof current.personalization_prefs === "object"
        ? current.personalization_prefs as Record<string, unknown>
        : {};
      const { error } = await supabase
        .from("profiles")
        .update({ personalization_prefs: { ...previous, copilot: preferences } })
        .eq("user_id", uid!);
      if (error) throw error;
      return preferences;
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData<CopilotProfile>(queryKey, (old) => ({
        ...(old ?? EMPTY_COPILOT_PROFILE),
        preferences,
      }));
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
