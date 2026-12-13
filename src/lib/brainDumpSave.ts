import { supabase } from "@/integrations/supabase/client";
import { situationByKey } from "@/data/situationTemplates";
import type { DumpItem } from "@/lib/brainDump";
export type DraftItem = DumpItem & { situationId: string };
export type DumpDraft = { text: string; items: DraftItem[] | null; historyId: string; completed: string[] };
export const emptyDumpDraft = (): DumpDraft => ({ text: "", items: null, historyId: crypto.randomUUID(), completed: [] });
const queues = new Map<string, Promise<void>>();
export function persistDumpDraft(uid: string, draft: DumpDraft) {
  const payload = JSON.parse(JSON.stringify(draft));
  const job = (queues.get(uid) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const { error } = await supabase.from("brain_dump_drafts").upsert({ user_id: uid, payload, updated_at: new Date().toISOString() });
    if (error) throw error;
  });
  queues.set(uid, job); return job;
}
export async function loadDumpDraft(uid: string): Promise<DumpDraft | null> {
  await queues.get(uid)?.catch(() => {});
  const { data, error } = await supabase.from("brain_dump_drafts").select("payload").eq("user_id", uid).maybeSingle();
  if (error) throw error;
  return data ? data.payload as unknown as DumpDraft : null;
}
export async function deleteDumpDraft(uid: string) {
  await queues.get(uid)?.catch(() => {});
  const { error } = await supabase.from("brain_dump_drafts").delete().eq("user_id", uid);
  if (error) throw error;
}
async function insertOnce(table: string, row: Record<string, unknown>) {
  const { error } = await supabase.from(table as "todo_items").upsert(row as never, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw error;
}
export async function commitDumpDraft(uid: string, draft: DumpDraft) {
  // Persist stable row IDs before ANY business write, including after reopening.
  await persistDumpDraft(uid, draft);
  for (const item of draft.items ?? []) {
    if (draft.completed.includes(item.key)) continue;
    const base = { id: item.key, user_id: uid };
    if (item.kind === "observation" && item.profileId) {
      const tpl = situationByKey(item.situationKey);
      await insertOnce("child_situations", { id: item.situationId, user_id: uid, profile_id: item.profileId, template_key: tpl?.key ?? null, title: tpl?.title ?? item.title, context: item.title, occurred_on: item.date ?? undefined });
      await insertOnce("child_situation_observations", { ...base, situation_id: item.situationId, profile_id: item.profileId, parent_note: item.title });
    } else if (item.kind === "rdv" && item.date) {
      await insertOnce("appointments", { ...base, title: item.title, appointment_at: new Date(`${item.date}T${item.time ?? "09:00"}:00`).toISOString(), domain: item.domain, profile_id: item.profileId });
    } else if (item.kind === "note") {
      await insertOnce("organisation_notes", { ...base, content: item.title, pinned: false });
    } else if (item.kind === "relance" && item.contactId) {
      const { error } = await supabase.from("business_contacts").update({ followup_date: item.date ?? new Date().toISOString().slice(0, 10), next_action: item.title }).eq("id", item.contactId).eq("user_id", uid);
      if (error) throw error;
    } else {
      await insertOnce("todo_items", { ...base, title: item.title, domain: item.domain, due_date: item.date, profile_id: item.profileId });
    }
    draft.completed.push(item.key);
    await persistDumpDraft(uid, draft);
  }
  await insertOnce("organisation_notes", { id: draft.historyId, user_id: uid, title: "Vidé de ma tête", content: draft.text.trim(), pinned: false });
  await deleteDumpDraft(uid);
}
