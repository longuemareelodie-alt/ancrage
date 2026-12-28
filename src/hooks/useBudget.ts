import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { readBudgetPrefs, type Bill, type BudgetPrefs, type Entry } from "@/lib/budgetInsights";

const PAGE = 1000;

async function allRows<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await read(out.length, out.length + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

async function readPrefs(uid: string) {
  const { data, error } = await supabase.from("profiles").select("personalization_prefs").eq("user_id", uid).maybeSingle();
  if (error) throw error;
  const prefs = data?.personalization_prefs;
  return prefs && typeof prefs === "object" ? (prefs as Record<string, unknown>) : {};
}

/** Uniquement le budget du compte connecté : les tables existantes, rien de parallèle. */
export async function fetchBudget(uid: string) {
  const [entries, bills, goals, prefs] = await Promise.all([
    allRows<Entry>((a, b) => supabase.from("budget_entries").select("id, kind, category, label, amount_cents, month, created_at")
      .eq("user_id", uid).order("created_at", { ascending: false }).order("id").range(a, b)),
    allRows<Bill>((a, b) => supabase.from("bills").select("id, label, amount_cents, due_date, is_paid, reminder_enabled, notes")
      .eq("user_id", uid).order("due_date").order("id").range(a, b)),
    allRows<{ id: string; title: string; done: boolean }>((a, b) => supabase.from("personal_goals").select("id, title, done")
      .eq("user_id", uid).eq("kind", "objectif").order("created_at").order("id").range(a, b)),
    readPrefs(uid),
  ]);
  return { entries, bills, goals, prefs: readBudgetPrefs(prefs) };
}

export function useBudget() {
  const { user } = useAuth();
  const uid = user?.id;
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["budget", uid], enabled: !!uid, queryFn: () => fetchBudget(uid!), retry: false });
  const refresh = () => client.invalidateQueries({ queryKey: ["budget", uid] });

  /** Jour de rentrée et montants visés : gardés avec les autres préférences, sans les écraser. */
  const prefs = useMutation({
    mutationFn: async (change: (current: BudgetPrefs) => BudgetPrefs) => {
      const previous = await readPrefs(uid!);
      const next = { ...previous, budget: change(readBudgetPrefs(previous)) };
      const saved = await supabase.from("profiles").update({ personalization_prefs: next }).eq("user_id", uid!).select("user_id");
      if (saved.error) throw saved.error;
      if (!saved.data?.length) throw new Error("Rien n'a été enregistré");
    },
    onSuccess: refresh,
    onError: () => toast.error("Enregistrement impossible. Réessaie."),
  });

  return { ...query, uid, refresh, savePrefs: prefs.mutateAsync, savingPrefs: prefs.isPending };
}
