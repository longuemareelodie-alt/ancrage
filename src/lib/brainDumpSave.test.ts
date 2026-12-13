import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ rows: new Map<string, Map<string, any>>(), fail: "" }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  if (!m.rows.has(table)) m.rows.set(table, new Map());
  const rows = m.rows.get(table)!;
  return {
    upsert: async (row: any, options: any) => {
      if (m.fail === table) { m.fail = ""; return { error: new Error("interrupted") }; }
      const key = row.id ?? row.user_id;
      if (!options?.ignoreDuplicates || !rows.has(key)) rows.set(key, structuredClone(row));
      return { error: null };
    },
    select: () => ({ eq: (_: string, uid: string) => ({ maybeSingle: async () => ({ data: rows.get(uid) ?? null, error: null }) }) }),
    delete: () => ({ eq: async (_: string, uid: string) => { rows.delete(uid); return { error: null }; } }),
  };
} } }));
import { emptyDumpDraft, persistDumpDraft, loadDumpDraft, commitDumpDraft, deleteDumpDraft, type DraftItem } from "./brainDumpSave";
const item = (kind: "tache" | "note" | "observation" = "tache"): DraftItem => ({ key: crypto.randomUUID(), situationId: crypto.randomUUID(), title: "Appeler l’école", kind, domain: null, date: null, time: null, profileId: kind === "observation" ? "child" : null, profileName: null, needsDate: false });
beforeEach(() => { m.rows.clear(); m.fail = ""; });
it("saisie puis fermeture conserve exactement le texte", async () => {
  const d = emptyDumpDraft(); d.text = "  Pensée\navec accents é 💛  ";
  await persistDumpDraft("u", d);
  expect((await loadDumpDraft("u"))?.text).toBe(d.text);
});
it("reprend le brouillon avec le tri et les identifiants inchangés", async () => {
  const d = { ...emptyDumpDraft(), text: "Texte", items: [item()] };
  await persistDumpDraft("u", d);
  expect(await loadDumpDraft("u")).toEqual(d);
});
it("reprend après sauvegarde partielle sans recréer la tâche", async () => {
  const d = { ...emptyDumpDraft(), text: "Texte", items: [item(), item("note")] };
  m.fail = "organisation_notes";
  await expect(commitDumpDraft("u", d)).rejects.toThrow();
  const restored = (await loadDumpDraft("u"))!;
  expect(restored.completed).toEqual([d.items[0].key]);
  await commitDumpDraft("u", restored);
  expect(m.rows.get("todo_items")?.size).toBe(1);
  expect(m.rows.get("organisation_notes")?.size).toBe(2);
});
it("double validation simultanée ne crée pas de tâches identiques", async () => {
  const d = { ...emptyDumpDraft(), text: "Texte", items: [item()] };
  await Promise.all([commitDumpDraft("u", structuredClone(d)), commitDumpDraft("u", structuredClone(d))]);
  expect(m.rows.get("todo_items")?.size).toBe(1);
  expect(m.rows.get("organisation_notes")?.size).toBe(1);
});
it("reprend une observation interrompue sans situation vide supplémentaire", async () => {
  const d = { ...emptyDumpDraft(), text: "Texte", items: [item("observation")] };
  m.fail = "child_situation_observations";
  await expect(commitDumpDraft("u", d)).rejects.toThrow();
  await commitDumpDraft("u", (await loadDumpDraft("u"))!);
  expect(m.rows.get("child_situations")?.size).toBe(1);
  expect(m.rows.get("child_situation_observations")?.size).toBe(1);
});
it("supprimer un brouillon préserve les tâches enregistrées et les autres comptes", async () => {
  const d = emptyDumpDraft(); await persistDumpDraft("u", d); await persistDumpDraft("other", d);
  m.rows.set("todo_items", new Map([["existing", { title: "À garder" }]]));
  await deleteDumpDraft("u");
  expect(await loadDumpDraft("u")).toBeNull();
  expect(await loadDumpDraft("other")).toEqual(d);
  expect(m.rows.get("todo_items")?.size).toBe(1);
});
