import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, any>;
const db: { profiles: Row[]; todo_items: Row[] } = { profiles: [], todo_items: [] };

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: "profiles" | "todo_items") => {
    const filters: ((r: Row) => boolean)[] = [];
    let action: "select" | "update" | "delete" | "insert" = "select";
    let payload: Row = {};
    const exec = () => {
      const rows = (db[table] ?? []).filter((r) => filters.every((f) => f(r)));
      if (action === "insert") {
        const row = { id: `task-${db.todo_items.length + 1}`, done: false, reminder_sent_at: null, ...payload };
        db[table].push(row);
        return [row];
      }
      if (action === "update") rows.forEach((r) => Object.assign(r, structuredClone(payload)));
      if (action === "delete") db[table] = db[table].filter((r) => !rows.includes(r));
      return structuredClone(rows);
    };
    const q: any = {
      select: () => q,
      order: () => q,
      limit: () => q,
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
      in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), q),
      update: (p: Row) => ((action = "update"), (payload = p), q),
      delete: () => ((action = "delete"), q),
      insert: (p: Row) => ((action = "insert"), (payload = p), q),
      single: async () => ({ data: exec()[0] ?? null, error: null }),
      maybeSingle: async () => ({ data: exec()[0] ?? null, error: null }),
      then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: exec(), error: null }).then(resolve),
    };
    return q;
  };
  return { supabase: { from } };
});

const auth = { user: { id: "moi" } };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));

import {
  addDemarche, disableReminder, dueOf, editDemarche, enableReminder, readDemarches, removeDemarche, setDue,
  setFinished, toggleSavedFiche,
} from "@/lib/demarches";
import { ficheMentioned, searchFiches } from "@/data/fiches";
import { helpNow } from "@/lib/helpNow";
import Demarches from "@/pages/Demarches";

const mine = () => readDemarches(db.profiles[0].personalization_prefs);
const other = () => db.profiles[1];

beforeEach(() => {
  db.profiles = [
    { user_id: "moi", reminders_enabled: true, personalization_prefs: { portrait: { hidden: ["x"] } } },
    { user_id: "autre", personalization_prefs: { demarches: [{ id: "secret", title: "Dossier d'un autre compte" }] } },
  ];
  db.todo_items = [{ id: "ailleurs", user_id: "autre", done: false, title: "Autre" }];
});

describe("Mes démarches", () => {
  it("garde les autres préférences et ne touche que le compte connecté", async () => {
    const before = structuredClone(other());
    await addDemarche("moi", "Carte d'identité", "administratif");
    await toggleSavedFiche("moi", "annuaire-caf");
    expect(db.profiles[0].personalization_prefs.portrait).toEqual({ hidden: ["x"] });
    expect(db.profiles[0].personalization_prefs.ressources.saved).toEqual(["annuaire-caf"]);
    expect(mine()).toHaveLength(1);
    expect(other()).toEqual(before);
  });

  it("garde deux changements faits coup sur coup", async () => {
    const id = await addDemarche("moi", "Dossier", "autre");
    const add = (label: string) =>
      editDemarche("moi", id, (d) => ({ ...d, steps: [...d.steps, { id: label, label, done: false }] }));
    await Promise.all([add("Un"), add("Deux")]);
    expect(mine()[0].steps.map((s) => s.label)).toEqual(["Un", "Deux"]);
  });

  it("ne crée une tâche que si un rappel est demandé, et jamais deux", async () => {
    const id = await addDemarche("moi", "Passeport", "administratif");
    await setDue("moi", id, "2027-02-10");
    expect(db.todo_items).toHaveLength(1);
    await enableReminder("moi", id, 24);
    await enableReminder("moi", id, 72);
    const tasks = db.todo_items.filter((t) => t.user_id === "moi");
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ due_date: "2027-02-10", reminder_offset_hours: 72, title: "Démarche : Passeport" });
  });

  it("suit la date reportée dans l'agenda et réarme le rappel quand l'échéance change", async () => {
    const id = await addDemarche("moi", "Passeport", "administratif");
    await setDue("moi", id, "2027-02-10");
    await enableReminder("moi", id, 24);
    const task = db.todo_items.find((t) => t.user_id === "moi")!;
    task.due_date = "2027-03-01";
    expect(dueOf(mine()[0], [task as any])).toBe("2027-03-01");
    task.reminder_sent_at = "2027-01-01";
    await setDue("moi", id, "2027-04-01");
    expect(task).toMatchObject({ due_date: "2027-04-01", reminder_sent_at: null });
    await disableReminder("moi", id);
    expect(db.todo_items.map((t) => t.id)).toEqual(["ailleurs"]);
    expect(mine()[0]).toMatchObject({ due: "2027-04-01", taskId: null });
  });

  it("coche le rappel à la fin, et garde la tâche faite à la suppression", async () => {
    const id = await addDemarche("moi", "Passeport", "administratif");
    await setDue("moi", id, "2027-02-10");
    await enableReminder("moi", id, 24);
    await setFinished("moi", id, true);
    expect(mine()[0].doneAt).toBeTruthy();
    expect(db.todo_items.find((t) => t.user_id === "moi")!.done).toBe(true);
    await removeDemarche("moi", id);
    expect(mine()).toHaveLength(0);
    expect(db.todo_items).toHaveLength(2);
  });

  it("demande le rappel choisi à l'écran", async () => {
    const id = await addDemarche("moi", "Passeport", "administratif");
    await setDue("moi", id, "2027-02-10");
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[`/ressources/demarches?ouvrir=${id}`]}>
          <Demarches />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.change(await screen.findByLabelText("Rappel"), { target: { value: "72" } });
    await waitFor(() => expect(db.todo_items.find((t) => t.user_id === "moi")?.reminder_offset_hours).toBe(72));
  });

  it("préremplit depuis un lien sans rien créer, et n'affiche rien d'un autre compte", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/ressources/demarches?titre=CAF&theme=administratif&ouvrir=secret"]}>
          <Demarches />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const name = await screen.findByLabelText("Nom de la démarche");
    expect(name).toHaveValue("CAF");
    expect(screen.queryByText("Dossier d'un autre compte")).toBeNull();
    expect(mine()).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    await waitFor(() => expect(mine().map((d) => d.title)).toEqual(["CAF"]));
  });
});

describe("Retrouver une ressource ou une démarche", () => {
  const ctx = { family: [{ id: "c", first_name: "Léo" }], contacts: [], supports: [], next: null };

  it("cherche sans tenir compte des accents et ne devine pas sur un mot courant", () => {
    expect(searchFiches("defenseur").map((f) => f.title)).toContain("Défenseur des Droits");
    expect(ficheMentioned("je cherche des infos sur l'autisme")?.id).toBe("trouble-tsa");
    expect(ficheMentioned("je fais attention au service")).toBeUndefined();
  });

  it("repart de la prochaine étape d'une démarche notée", () => {
    const result = helpNow("où j'en suis pour le passeport ?", {
      ...ctx, demarches: [{ id: "d1", title: "Passeport de Léo", step: "Faire la photo" }],
    });
    expect(result).toMatchObject({ type: "answer", firstAction: "Faire la photo" });
    const other = helpNow("Léo veut jouer", { ...ctx, demarches: [{ id: "d1", title: "Passeport de Léo", step: null }] });
    expect(JSON.stringify(other)).not.toContain("Ouvrir ma démarche");
  });
});
