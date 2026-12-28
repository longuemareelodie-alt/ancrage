import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchFamilyData } from "@/lib/familyOverview";

/**
 * Données familiales du compte connecté. Relues à chaque visite et oubliées en
 * quittant l'écran : un accès retiré ne reste pas affiché depuis la mémoire.
 */
export function useFamilyData() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["family-overview", user?.id],
    enabled: !!user?.id,
    queryFn: () => fetchFamilyData(user!.id),
    refetchOnMount: "always",
    gcTime: 0,
    retry: false,
  });
}
