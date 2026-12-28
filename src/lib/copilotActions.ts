/**
 * Les écritures proposées par le Copilote, toutes après confirmation, dans les
 * tables existantes. Chacune relit la ligne enregistrée : sans retour du
 * serveur, elle échoue — le Copilote n'annonce jamais une action non enregistrée.
 */
import { supabase } from "@/integrations/supabase/client";
import { nextDayKey } from "@/lib/dayPlan";
import { rescheduleFields } from "@/lib/organisation";
import { asRecord, updatePrefs } from "@/lib/profilePrefs";

const saved = (result: { data: unknown[] | null; error: unknown }) => {
  if (result.error) throw result.error;
  if (!result.data?.length) throw new Error("Rien n'a été enregistré");
};

/** `reminder` : heures avant l'échéance, ou `null` pour ne recevoir aucun e-mail. */
export async function createTask(uid: string, task: { title: string; due: string | null; reminder: number | null }) {
  saved(await supabase.from("todo_items").insert({
    user_id: uid,
    title: task.title.trim().slice(0, 200),
    due_date: task.due,
    ...(task.due && task.reminder !== null
      ? { reminder_offset_hours: task.reminder }
      // Sans rappel demandé, l'envoi est marqué comme déjà traité.
      : task.due ? { reminder_sent_at: new Date().toISOString() } : {}),
  }).select("id"));
}

export async function createNote(uid: string, content: string) {
  saved(await supabase.from("organisation_notes").insert({ user_id: uid, content: content.trim(), pinned: false }).select("id"));
}

export async function addNeed(uid: string, text: string) {
  await updatePrefs(uid, (previous) => {
    const list = Array.isArray(asRecord(previous).situations) ? (previous.situations as string[]) : [];
    return { ...previous, situations: [...list, text.trim().slice(0, 200)].slice(-30) };
  });
}

export async function planRelance(uid: string, contactId: string, nextAction: string, date: string) {
  saved(await supabase
    .from("business_contacts")
    .update({ followup_date: date, next_action: nextAction.trim().slice(0, 200) })
    .eq("id", contactId)
    .eq("user_id", uid)
    .select("id"));
}

/**
 * Reporte au lendemain les seules tâches choisies, si elles sont toujours à faire
 * aujourd'hui. Renvoie le nombre réellement déplacé.
 */
export async function postponeTasks(uid: string, ids: string[], today: string) {
  const results = await Promise.all(ids.map((id) =>
    supabase.from("todo_items").update(rescheduleFields(nextDayKey(today)))
      .eq("id", id).eq("user_id", uid).eq("done", false).eq("due_date", today).select("id")));
  const moved = results.filter((r) => !r.error && r.data?.length).length;
  return { moved, failed: ids.length - moved };
}
