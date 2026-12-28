import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { fetchPortraitData, type PortraitData } from "@/lib/personalContext";
import { readPortraitPrefs, savePortraitPrefs, type PortraitPrefs } from "@/lib/portrait";

/** Notes du portrait et choix d'affichage. Relu à chaque ouverture de l'écran. */
export function usePortrait() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = ["portrait", user?.id];

  const query = useQuery({
    queryKey,
    enabled: !!user,
    refetchOnMount: "always",
    queryFn: () => fetchPortraitData(user!.id),
  });

  const mutation = useMutation({
    mutationFn: (change: (current: PortraitPrefs) => PortraitPrefs) => savePortraitPrefs(user!.id, change),
    onSuccess: async (next) => {
      // Une relecture encore en cours ne doit pas écraser le choix qui vient d'être enregistré.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<PortraitData>(queryKey, (old) =>
        old?.profile ? { ...old, profile: { ...old.profile, personalization_prefs: next } } : old,
      );
    },
    onError: () =>
      toast({ title: "Ce n'est pas enregistré", description: "Vérifie ta connexion et réessaie.", variant: "destructive" }),
  });

  return {
    ...query,
    prefs: readPortraitPrefs(query.data?.profile?.personalization_prefs),
    update: mutation.mutateAsync,
    saving: mutation.isPending,
  };
}
