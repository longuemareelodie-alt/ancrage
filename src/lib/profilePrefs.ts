/**
 * Lecture et écriture de `profiles.personalization_prefs`, le seul emplacement
 * des préférences du compte. Chaque écriture relit le profil et attend la
 * précédente, pour que deux réglages rapprochés ne s'écrasent pas.
 */
import { supabase } from "@/integrations/supabase/client";

export const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

let queue: Promise<unknown> = Promise.resolve();

export function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job);
  queue = next.catch(() => undefined);
  return next;
}

export async function readPrefs(uid: string) {
  const { data, error } = await supabase.from("profiles").select("personalization_prefs").eq("user_id", uid).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Profil introuvable");
  return asRecord(data.personalization_prefs);
}

/** À appeler depuis une tâche déjà en file (`enqueue`). */
export async function writePrefs(uid: string, change: (previous: Record<string, unknown>) => Record<string, unknown>) {
  const next = change(await readPrefs(uid));
  const saved = await supabase.from("profiles").update({ personalization_prefs: next as never }).eq("user_id", uid).select("user_id");
  if (saved.error) throw saved.error;
  if (!saved.data?.length) throw new Error("Rien n'a été enregistré");
  return next;
}

export const updatePrefs = (uid: string, change: (previous: Record<string, unknown>) => Record<string, unknown>) =>
  enqueue(() => writePrefs(uid, change));
