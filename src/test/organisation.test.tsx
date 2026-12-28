import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  eventFields, findConflicts, groupOpenTasks, isBusyDay, suggestSpread, toCalendarItems, shiftDay, dayKey,
  type AgendaEvent, type Todo,
} from "@/lib/organisation";

const db = vi.hoisted(() => ({
  rows: {} as Record<string, any[]>,
  writes: [] as { table: string; op: string; payload?: any; filters: [string, unknown][] }[],
  reads: [] as { table: string; filters: [string, unknown][] }[],
  fail: false,
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    let op = "select";
    let payload: unknown;
    const filters: [string, unknown][] = [];
    const chain: any = {};
    ["select", "order", "gte", "lte", "range", "limit"].forEach((m) => { chain[m] = () => chain; });
    chain.eq = (column: string, value: unknown) => { filters.push([column, value]); return chain; };
    ["insert", "update", "delete"].forEach((m) => { chain[m] = (p?: unknown) => { op = m; payload = p; return chain; }; });
    chain.then = (resolve: any, reject: any) => {
      if (op === "select") db.reads.push({ table, filters });
      else db.writes.push({ table, op, payload, filters });
      const result = db.fail ? { data: null, error: { message: "coupure" } } : { data: db.rows[table] ?? [], error: null };
      return Promise.resolve(result).then(resolve, reject);
    };
    return chain;
  };
  return { supabase: { from } };
});
vi.mock("@/hooks/usePulseState", () => ({ usePulseState: () => ({ state: null }) }));
vi.mock("@/hooks/useCopilotProfile", () => ({ useCopilotProfile: () => ({ profile: { preferences: { availableMinutes: null } } }) }));
vi.mock("@/components/VoiceDictationButton", () => ({ default: () => null }));
vi.mock("@/components/pulse/MascotPicker", () => ({ default: () => null }));

import TasksTab from "@/components/organisation/TasksTab";
import EventDialog from "@/components/organisation/EventDialog";
import { useOrganisation } from "@/hooks/useOrganisation";

const today = dayKey(new Date());
const event = (over: Partial<AgendaEvent>): AgendaEvent => ({
  id: "e1", title: "Réunion", description: null, event_date: "2026-03-10", event_time: "09:00:00",
  location: null, category: "travail", reminder_offset_hours: 24, ...over,
});
const task = (over: Partial<Todo>): Todo => ({
  id: "t", title: "Ranger", done: false, priority: "normal", due_date: null,
  reminder_offset_hours: 24, domain: null, profile_id: null, updated_at: "2026-03-01T10:00:00Z", ...over,
});

describe("Organisation : règles", () => {
  it("signale la même heure et un écart de moins d'une heure, pas au-delà", () => {
    const items = toCalendarItems([
      event({ id: "a" }),
      event({ id: "b", title: "Dentiste" }),
      event({ id: "c", title: "Appel", event_time: "09:45" }),
      event({ id: "d", title: "Sport", event_time: "11:00" }),
    ], []);
    const conflicts = findConflicts(items);
    expect(conflicts.get("agenda-a")?.level).toBe("same");
    expect(conflicts.get("agenda-c")?.level).toBe("close");
    expect(conflicts.has("agenda-d")).toBe(false);
  });

  it("n'affiche qu'une fois un rendez-vous santé aussi noté dans l'agenda", () => {
    const at = new Date(2026, 2, 10, 9, 0).toISOString();
    const items = toCalendarItems(
      [event({ title: "Pédiatre" })],
      [{ id: "r1", title: "pédiatre", appointment_at: at, location: null }, { id: "r2", title: "ORL", appointment_at: at, location: null }],
    );
    expect(items.map((i) => i.key)).toEqual(["rdv-r2", "agenda-e1"]);
  });

  it("repère une journée chargée avec le même seuil qu'« Aujourd'hui »", () => {
    expect(isBusyDay(3, 0)).toBe(true);
    expect(isBusyDay(2, 3)).toBe(false);
    expect(isBusyDay(0, 4)).toBe(true);
  });

  it("sépare l'urgent de l'important et laisse les terminées hors des listes", () => {
    const groups = groupOpenTasks([
      task({ id: "late", due_date: "2026-03-08" }),
      task({ id: "imp", priority: "haute", due_date: "2026-03-20" }),
      task({ id: "today", due_date: "2026-03-10" }),
      task({ id: "done", done: true, due_date: "2026-03-08" }),
    ], "2026-03-10");
    expect(groups.map((g) => [g.id, g.tasks.map((t) => t.id)])).toEqual([["urgent", ["late"]], ["today", ["today"]], ["important", ["imp"]]]);
  });

  it("propose une répartition qui respecte la capacité, les journées légères et l'important déjà daté", () => {
    const todos = ["a", "b", "c", "d", "e"].map((id) => task({ id, due_date: "2026-03-10" }))
      .concat(task({ id: "imp", priority: "haute", due_date: "2026-03-11" }));
    const { moves } = suggestSpread(todos, {
      today: "2026-03-10", energy: null, availableMinutes: null,
      days: { "2026-03-11": { commitments: 0, priorities: 0, lightDay: true } },
    });
    expect(moves.map((m) => m.task.id)).toEqual(["d", "e"]);
    expect(moves.every((m) => m.to === "2026-03-12" && m.reason === "charge")).toBe(true);
  });

  it("ramène un retard important à aujourd'hui avant les tâches ordinaires", () => {
    const { moves } = suggestSpread([
      task({ id: "vieux", priority: "haute", due_date: "2026-03-08" }),
      task({ id: "jour", due_date: "2026-03-10" }),
    ], { today: "2026-03-10", energy: null, availableMinutes: null, days: { "2026-03-10": { commitments: 3, priorities: 0, lightDay: false } } });
    expect(moves.map((m) => [m.task.id, m.to])).toEqual([["vieux", "2026-03-10"], ["jour", "2026-03-11"]]);
  });

  it("tient compte du temps disponible renseigné", () => {
    const { moves, unplaced } = suggestSpread([task({ id: "x" })], { today: "2026-03-10", energy: null, availableMinutes: 0, days: {} });
    expect(moves).toEqual([]);
    expect(unplaced).toBe(1);
  });

  it("réarme le rappel seulement quand le moment de l'événement change", () => {
    const draft = { title: "Réunion", event_date: "2026-03-10", event_time: "09:00", location: "Bureau", category: "travail", description: "", reminder_offset_hours: 24 };
    expect(eventFields(draft, event({}))).not.toHaveProperty("reminder_sent_at");
    expect(eventFields({ ...draft, event_date: "2026-03-11" }, event({}))).toHaveProperty("reminder_sent_at", null);
  });
});

const wrap = (node: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{node}</MemoryRouter>
  </QueryClientProvider>
);

describe("Organisation : écrans", () => {
  beforeEach(() => { db.rows = {}; db.writes = []; db.reads = []; db.fail = false; });

  it("ne lit que les lignes du compte connecté et remonte les erreurs", async () => {
    const Probe = () => {
      const { isError, data } = useOrganisation("moi");
      return <p>{isError ? "erreur" : data ? "ok" : "…"}</p>;
    };
    const view = render(wrap(<Probe />));
    await screen.findByText("ok");
    expect(db.reads).toHaveLength(5);
    expect(db.reads.every((r) => r.filters.some(([c, v]) => c === "user_id" && v === "moi"))).toBe(true);
    view.unmount();
    db.fail = true;
    render(wrap(<Probe />));
    expect(await screen.findByText("erreur")).toBeInTheDocument();
  });

  it("n'écrit rien tant que la répartition n'est pas acceptée, puis reporte et réarme le rappel", async () => {
    const data = { events: [], appointments: [], planner: [], members: [], todos: [task({ id: "late", title: "Impôts", due_date: shiftDay(today, -2) })] };
    render(<TasksTab userId="moi" data={data} onChanged={() => {}} />);
    const plan = screen.getByRole("region", { name: "Répartir mes tâches" });
    fireEvent.click(within(plan).getByRole("button", { name: "Répartir mes tâches sur 7 jours" }));
    expect(db.writes).toEqual([]);
    fireEvent.click(within(plan).getByRole("button", { name: "Déplacer Impôts" }));
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(db.writes[0]).toMatchObject({ table: "todo_items", op: "update", payload: { due_date: today, reminder_sent_at: null }, filters: [["id", "late"]] });
  });

  it("garde l'historique daté des tâches terminées et demande confirmation avant de supprimer", () => {
    const data = { events: [], appointments: [], planner: [], members: [], todos: [task({ id: "f", title: "Courrier", done: true, updated_at: "2026-03-05T12:00:00Z" })] };
    render(<TasksTab userId="moi" data={data} onChanged={() => {}} />);
    expect(screen.getByText("Historique · 1 terminée")).toBeInTheDocument();
    expect(screen.getByText("Terminée le 5 mars 2026")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Supprimer Courrier" }));
    expect(db.writes).toEqual([]);
    expect(screen.getByRole("button", { name: "Confirmer" })).toBeInTheDocument();
  });

  it("modifie l'événement existant au lieu d'en créer un second", async () => {
    const existing = event({ id: "e9", event_date: "2026-03-10" });
    render(<EventDialog userId="moi" target={{ event: existing }} items={[]} members={[]} onClose={() => {}} onSaved={() => {}} />);
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-03-12" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(db.writes[0]).toMatchObject({ op: "update", payload: { event_date: "2026-03-12", reminder_sent_at: null }, filters: [["id", "e9"], ["user_id", "moi"]] });
    expect(db.writes[0].payload).not.toHaveProperty("profile_id");
  });
});
