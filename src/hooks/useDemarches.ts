import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { emitPulseChange } from "@/lib/pulseBus";
import { supabase } from "@/integrations/supabase/client";
import { readDemarches, readSavedFiches, type ReminderTask } from "@/lib/demarches";

async function fetchDemarches(uid: string) {
  const profile = await supabase.from("profiles").select("personalization_prefs, reminders_enabled").eq("user_id", uid).maybeSingle();
  if (profile.error) throw profile.error;
  const demarches = readDemarches(profile.data?.personalization_prefs);
  const taskIds = demarches.flatMap((d) => (d.taskId ? [d.taskId] : []));
  let tasks: ReminderTask[] = [];
  if (taskIds.length) {
    const found = await supabase.from("todo_items").select("id, due_date, done, reminder_offset_hours").eq("user_id", uid).in("id", taskIds);
    if (found.error) throw found.error;
    tasks = found.data ?? [];
  }
  return {
    demarches,
    tasks,
    saved: readSavedFiches(profile.data?.personalization_prefs),
    remindersEnabled: profile.data?.reminders_enabled !== false,
  };
}

/** Démarches et fiches enregistrées du compte connecté. */
export function useDemarches() {
  const { user } = useAuth();
  const { toast } = useToast();
  const client = useQueryClient();
  const queryKey = ["demarches", user?.id];

  const query = useQuery({
    queryKey,
    enabled: !!user,
    refetchOnMount: "always",
    queryFn: () => fetchDemarches(user!.id),
  });

  const mutation = useMutation({
    mutationFn: (job: (uid: string) => Promise<unknown>) => job(user!.id),
    onError: () =>
      toast({ title: "Ce n'est pas enregistré", description: "Vérifie ta connexion et réessaie.", variant: "destructive" }),
    onSettled: async () => {
      await client.invalidateQueries({ queryKey });
      // Les rappels sont des tâches : l'agenda et « Aujourd'hui » doivent les relire.
      await client.invalidateQueries({ queryKey: ["organisation", user?.id] });
      emitPulseChange();
    },
  });

  /** Vrai seulement si l'écriture est confirmée. */
  const run = (job: (uid: string) => Promise<unknown>) =>
    mutation.mutateAsync(job).then(() => true, () => false);

  return { ...query, run };
}
