/**
 * « Mes démarches » : notes personnelles gardées dans le profil existant
 * (personalization_prefs.demarches), visibles du seul compte. Le rappel
 * facultatif est une tâche ordinaire de `todo_items` : il apparaît dans
 * l'agenda existant, sans second système.
 */
import { supabase } from "@/integrations/supabase/client";
import { rescheduleFields } from "@/lib/organisation";

export type DemarcheStep = { id: string; label: string; done: boolean };
export type DemarcheDocument = { id: string; label: string; ready: boolean; vaultId: string | null };
export type Demarche = {
  id: string;
  title: string;
  theme: string;
  createdAt: string;
  doneAt: string | null;
  due: string | null;
  /** Tâche de rappel liée, si la personne l'a demandée. */
  taskId: string | null;
  steps: DemarcheStep[];
  documents: DemarcheDocument[];
};

export type ReminderTask = { id: string; due_date: string | null; done: boolean; reminder_offset_hours: number };

export const DEMARCHE_THEMES = [
  { id: "administratif", label: "Administratif" },
  { id: "sante", label: "Santé" },
  { id: "ecole", label: "École" },
  { id: "logement", label: "Logement" },
  { id: "travail", label: "Travail" },
  { id: "autre", label: "Autre" },
] as const;

export const themeLabel = (id: string) => DEMARCHE_THEMES.find((t) => t.id === id)?.label ?? "Autre";

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const list = (value: unknown) => (Array.isArray(value) ? value.map(record) : []);
const text = (value: unknown) => (typeof value === "string" ? value : "");
const day = (value: unknown) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null);

export function readDemarches(prefs: unknown): Demarche[] {
  return list(record(prefs).demarches)
    .filter((d) => text(d.id) && text(d.title))
    .map((d) => ({
      id: text(d.id),
      title: text(d.title),
      theme: text(d.theme) || "autre",
      createdAt: text(d.createdAt),
      doneAt: text(d.doneAt) || null,
      due: day(d.due),
      taskId: text(d.taskId) || null,
      steps: list(d.steps).map((s) => ({ id: text(s.id), label: text(s.label), done: s.done === true })),
      documents: list(d.documents).map((s) => ({ id: text(s.id), label: text(s.label), ready: s.ready === true, vaultId: text(s.vaultId) || null })),
    }));
}

export const readSavedFiches = (prefs: unknown): string[] => {
  const saved = record(record(prefs).ressources).saved;
  return Array.isArray(saved) ? saved.filter((v): v is string => typeof v === "string") : [];
};

export const nextStep = (d: Demarche) => d.steps.find((s) => !s.done) ?? null;

/** La date de la tâche de rappel fait foi : elle a pu être reportée dans l'agenda. */
export function dueOf(d: Demarche, tasks: ReminderTask[]) {
  const task = tasks.find((t) => t.id === d.taskId);
  return task ? task.due_date : d.due;
}

export const reminderOf = (d: Demarche, tasks: ReminderTask[]) => tasks.find((t) => t.id === d.taskId) ?? null;

/** En cours d'abord par échéance la plus proche, puis les plus récentes. */
export function sortOpen(demarches: Demarche[], tasks: ReminderTask[]) {
  return demarches
    .filter((d) => !d.doneAt)
    .sort((a, b) => (dueOf(a, tasks) ?? "9999").localeCompare(dueOf(b, tasks) ?? "9999") || b.createdAt.localeCompare(a.createdAt));
}

export const sortDone = (demarches: Demarche[]) =>
  demarches.filter((d) => d.doneAt).sort((a, b) => b.doneAt!.localeCompare(a.doneAt!));

/* ---------- Écriture ---------- */

let queue: Promise<unknown> = Promise.resolve();

/** Une écriture à la fois : deux touchers rapprochés ne s'écrasent pas. */
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job);
  queue = next.catch(() => undefined);
  return next;
}

async function readPrefs(uid: string) {
  const { data, error } = await supabase.from("profiles").select("personalization_prefs").eq("user_id", uid).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Profil introuvable");
  return record(data.personalization_prefs);
}

/** Relit le profil avant d'écrire : les autres préférences du compte sont conservées. */
async function writePrefs(uid: string, patch: (previous: Record<string, unknown>) => Record<string, unknown>) {
  const previous = await readPrefs(uid);
  const next = { ...previous, ...patch(previous) };
  const saved = await supabase.from("profiles").update({ personalization_prefs: next as never }).eq("user_id", uid).select("user_id");
  if (saved.error) throw saved.error;
  if (!saved.data?.length) throw new Error("Rien n'a été enregistré");
  return next;
}

export const toggleSavedFiche = (uid: string, ficheId: string) =>
  enqueue(() =>
    writePrefs(uid, (previous) => {
      const saved = readSavedFiches(previous);
      return {
        ressources: {
          ...record(previous.ressources),
          saved: saved.includes(ficheId) ? saved.filter((id) => id !== ficheId) : [...saved, ficheId],
        },
      };
    }),
  );

const save = (uid: string, change: (current: Demarche[]) => Demarche[]) =>
  writePrefs(uid, (previous) => ({ demarches: change(readDemarches(previous)) }));

const replace = (uid: string, id: string, change: (d: Demarche) => Demarche) =>
  save(uid, (all) => all.map((d) => (d.id === id ? change(d) : d)));

async function find(uid: string, id: string) {
  const found = readDemarches(await readPrefs(uid)).find((d) => d.id === id);
  if (!found) throw new Error("Démarche introuvable");
  return found;
}

async function findTask(uid: string, taskId: string | null): Promise<ReminderTask | null> {
  if (!taskId) return null;
  const { data, error } = await supabase
    .from("todo_items").select("id, due_date, done, reminder_offset_hours").eq("id", taskId).eq("user_id", uid).maybeSingle();
  if (error) throw error;
  return data;
}

async function updateTask(uid: string, taskId: string, patch: Record<string, unknown>) {
  const { error } = await supabase.from("todo_items").update(patch as never).eq("id", taskId).eq("user_id", uid);
  if (error) throw error;
}

async function deleteTask(uid: string, taskId: string) {
  const { error } = await supabase.from("todo_items").delete().eq("id", taskId).eq("user_id", uid);
  if (error) throw error;
}

export const addDemarche = (uid: string, title: string, theme: string) =>
  enqueue(async () => {
    const demarche: Demarche = {
      id: crypto.randomUUID(), title: title.trim().slice(0, 120), theme, createdAt: new Date().toISOString(),
      doneAt: null, due: null, taskId: null, steps: [], documents: [],
    };
    await save(uid, (all) => [...all, demarche]);
    return demarche.id;
  });

/** Étapes et documents. */
export const editDemarche = (uid: string, id: string, change: (d: Demarche) => Demarche) =>
  enqueue(() => replace(uid, id, change));

export const setDue = (uid: string, id: string, due: string | null) =>
  enqueue(async () => {
    const d = await find(uid, id);
    const task = await findTask(uid, d.taskId);
    if (task && due) await updateTask(uid, task.id, rescheduleFields(due));
    if (task && !due) await deleteTask(uid, task.id);
    await replace(uid, id, (x) => ({ ...x, due, taskId: task && due ? task.id : null }));
  });

export const enableReminder = (uid: string, id: string, offsetHours: number) =>
  enqueue(async () => {
    const d = await find(uid, id);
    const existing = await findTask(uid, d.taskId);
    if (existing) {
      await updateTask(uid, existing.id, { reminder_offset_hours: offsetHours, reminder_sent_at: null });
      return;
    }
    if (!d.due) throw new Error("Aucune échéance");
    const { data, error } = await supabase
      .from("todo_items")
      .insert({ user_id: uid, title: `Démarche : ${d.title}`.slice(0, 200), due_date: d.due, reminder_offset_hours: offsetHours, domain: "admin" })
      .select("id")
      .single();
    if (error) throw error;
    try {
      await replace(uid, id, (x) => ({ ...x, taskId: data.id }));
    } catch (e) {
      // La démarche n'a pas été liée : on ne laisse pas de tâche orpheline.
      await deleteTask(uid, data.id);
      throw e;
    }
  });

export const disableReminder = (uid: string, id: string) =>
  enqueue(async () => {
    const d = await find(uid, id);
    const task = await findTask(uid, d.taskId);
    if (task) await deleteTask(uid, task.id);
    await replace(uid, id, (x) => ({ ...x, due: task?.due_date ?? x.due, taskId: null }));
  });

/** Terminer coche aussi le rappel ; rouvrir le décoche. */
export const setFinished = (uid: string, id: string, finished: boolean) =>
  enqueue(async () => {
    const d = await find(uid, id);
    const task = await findTask(uid, d.taskId);
    if (task) await updateTask(uid, task.id, { done: finished });
    await replace(uid, id, (x) => ({ ...x, doneAt: finished ? new Date().toISOString() : null }));
  });

/** Une tâche déjà cochée reste dans l'historique des tâches. */
export const removeDemarche = (uid: string, id: string) =>
  enqueue(async () => {
    const d = await find(uid, id);
    const task = await findTask(uid, d.taskId);
    if (task && !task.done) await deleteTask(uid, task.id);
    await save(uid, (all) => all.filter((x) => x.id !== id));
  });
