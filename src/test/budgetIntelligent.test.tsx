import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  answerBudget, estimate, history, monthSummary, nextPayDate, parseAmount, reclassification, risks, savingIdea, suggestCategory,
  type Bill, type Entry,
} from "@/lib/budgetInsights";

const db = vi.hoisted(() => ({
  rows: {} as Record<string, any>,
  fail: false,
  writes: [] as { table: string; op: string; value: any }[],
  filters: [] as string[],
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    let single = false;
    let write: { op: string; value: any } | null = null;
    const run = () => {
      if (write) {
        db.writes.push({ table, ...write });
        if (table === "profiles") db.rows.profiles = { ...db.rows.profiles, ...write.value };
        return { data: [{ user_id: "u1" }], error: null };
      }
      if (db.fail) return { data: null, error: { message: "panne" } };
      return { data: db.rows[table] ?? (single ? null : []), error: null };
    };
    const builder: any = new Proxy({}, {
      get(_t, prop) {
        if (prop === "then") return (ok: any, ko: any) => Promise.resolve(run()).then(ok, ko);
        if (prop === "insert" || prop === "update") return (value: any) => { write = { op: prop, value }; return builder; };
        if (prop === "eq") return (column: string, value: string) => { db.filters.push(`${table}.${column}=${value}`); return builder; };
        if (prop === "maybeSingle") return () => { single = true; return builder; };
        return () => builder;
      },
    });
    return builder;
  };
  return { supabase: { from } };
});
vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "u1" };
  return { useAuth: () => ({ user }) };
});

import Budget from "@/pages/Budget";

const TODAY = new Date(2026, 11, 20, 12);
const line = (id: string, kind: Entry["kind"], label: string, euros: number, month = "2026-12", category = "Divers"): Entry =>
  ({ id, kind, label, category, amount_cents: euros * 100, month: `${month}-01`, created_at: `${month}-01T10:00:00Z` });
const bill = (id: string, label: string, euros: number, due: string, paid = false): Bill =>
  ({ id, label, amount_cents: euros * 100, due_date: due, is_paid: paid, reminder_enabled: true, notes: null });

const ENTRIES = [
  line("i", "income", "Salaire", 2000, "2026-12", "Salaire"),
  line("f", "fixed", "Loyer", 800, "2026-12", "Loyer / Prêt"),
  line("v", "variable", "Courses", 300, "2026-12", "Courses alimentaires"),
  line("old", "variable", "Courses", 200, "2026-11", "Courses alimentaires"),
];
const BILLS = [bill("b1", "Loyer", 800, "2026-12-05", true), bill("b2", "EDF", 100, "2026-12-28"), bill("b3", "Eau", 50, "2027-01-03")];

describe("Calculs du budget", () => {
  it("déduit les factures sans compter deux fois celle déjà notée en ligne", () => {
    expect(monthSummary(ENTRIES, BILLS, "2026-12", TODAY)).toMatchObject({ balance: 90000, billsCents: 10000, available: 80000 });
  });

  it("estime jusqu'à la prochaine rentrée indiquée, factures d'ici là comprises", () => {
    const e = estimate(ENTRIES, BILLS, 5, TODAY)!;
    expect([format(e.until, "yyyy-MM-dd"), e.days, e.available, e.laterBillsCents]).toEqual(["2027-01-05", 16, 75000, 5000]);
    expect(e.perDay).toBe(Math.floor(75000 / 16));
    expect(estimate(ENTRIES, BILLS, null, TODAY)).toMatchObject({ payDate: null, days: 12 });
    expect(format(nextPayDate(31, new Date(2027, 1, 10)), "yyyy-MM-dd")).toBe("2027-02-28");
  });

  it("n'invente aucun solde sans revenu noté", () => {
    const expensesOnly = ENTRIES.filter((e) => e.kind !== "income");
    expect(estimate(expensesOnly, BILLS, 5, TODAY)).toBeNull();
    const answer = answerBudget("Combien me reste-t-il ?", { entries: expensesOnly, bills: BILLS, payDay: 5 }, "2026-12", TODAY);
    expect(answer.text).toContain("je ne peux pas calculer de solde");
    expect(answerBudget("météo ?", { entries: [], bills: [], payDay: null }, "2026-12", TODAY).text).toContain("seulement à partir de ton budget");
  });

  it("signale les dépassements et les postes au-dessus de la moyenne", () => {
    const over = [...ENTRIES, line("x", "variable", "Vacances", 1000)];
    expect(risks(over, BILLS, "2026-12", TODAY).map((r) => r.text).join(" ")).toContain("dépassent les revenus notés");
    expect(risks(ENTRIES, BILLS, "2026-12", TODAY).map((r) => r.text).join(" ")).toContain("Courses alimentaires");
    expect(history(ENTRIES, [], TODAY).map((m) => m.key)).toEqual(["2026-12", "2026-11"]);
  });

  it("répond avec les montants enregistrés", () => {
    const data = { entries: ENTRIES, bills: BILLS, payDay: null };
    expect(answerBudget("combien en courses ?", data, "2026-12", TODAY).text).toMatch(/300\s€/);
    expect(answerBudget("Quelles sont mes prochaines échéances ?", data, "2026-12", TODAY).details).toHaveLength(2);
  });

  it("propose une catégorie et une épargne facultative seulement quand c'est possible", () => {
    expect(suggestCategory("Courses Lidl", "variable")).toBe("Courses alimentaires");
    expect(suggestCategory("Cadeau", "variable")).toBe("Cadeaux");
    expect(suggestCategory("Truc", "variable")).toBeNull();
    expect(reclassification(line("d", "variable", "Pharmacie", 10))).toBe("Pharmacie / Santé");
    expect(savingIdea(80000, 100000, 40000)).toEqual({ monthly: 12000, months: 5 });
    expect(savingIdea(-100, 100000, 0)).toBeNull();
    expect([parseAmount("1 234,50"), parseAmount("-3"), parseAmount("abc")]).toEqual([123450, null, null]);
  });
});

const month = format(new Date(), "yyyy-MM");
const show = (path = "/budget") => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[path]}><Budget /></MemoryRouter>
  </QueryClientProvider>,
);

describe("Écran Budget", () => {
  beforeEach(() => {
    db.fail = false;
    db.writes = [];
    db.filters = [];
    db.rows = {
      budget_entries: [line("i", "income", "Salaire", 2000, month, "Salaire"), line("d", "variable", "Pharmacie", 20, month)],
      bills: [],
      personal_goals: [{ id: "g1", title: "Vacances d'été", done: false }],
      profiles: { personalization_prefs: { copilot: { guidance: "essentiel" } } },
    };
  });
  afterEach(cleanup);

  it("ne lit que le budget du compte connecté", async () => {
    show();
    await screen.findByRole("region", { name: "Synthèse du mois" });
    for (const table of ["budget_entries", "bills", "personal_goals", "profiles"]) expect(db.filters).toContain(`${table}.user_id=u1`);
  });

  it("n'affiche jamais zéro à la place de données illisibles", async () => {
    db.fail = true;
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de charger ton budget");
    expect(screen.queryByRole("region", { name: "Synthèse du mois" })).not.toBeInTheDocument();
  });

  it("note une dépense avec une catégorie proposée d'après le libellé", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Dépense" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Montant (€)"), { target: { value: "12,50" } });
    fireEvent.change(within(dialog).getByLabelText("Libellé"), { target: { value: "Essence" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(db.writes[0]).toMatchObject({ table: "budget_entries", op: "insert", value: { user_id: "u1", amount_cents: 1250, category: "Essence / Transport", month: `${month}-01` } });
  });

  it("corrige une catégorie sur la ligne existante, sans en créer une autre", async () => {
    show("/budget?onglet=lignes");
    fireEvent.click(await screen.findByRole("button", { name: "Ranger dans « Pharmacie / Santé » ?" }));
    await waitFor(() => expect(db.writes).toEqual([{ table: "budget_entries", op: "update", value: { category: "Pharmacie / Santé" } }]));
  });

  it("suit un objectif existant sans écraser les autres préférences", async () => {
    show("/budget?onglet=epargne");
    fireEvent.click(await screen.findByRole("button", { name: "Vacances d'été" }));
    fireEvent.change(screen.getByLabelText("Montant visé (€)"), { target: { value: "1000" } });
    fireEvent.change(screen.getByLabelText("Déjà de côté (€)"), { target: { value: "250" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le suivi" }));
    expect(await screen.findByRole("progressbar", { name: "Progrès : Vacances d'été" })).toHaveAttribute("aria-valuenow", "25");
    expect(db.writes).toEqual([{ table: "profiles", op: "update", value: { personalization_prefs: {
      copilot: { guidance: "essentiel" },
      budget: { payDay: null, goals: { g1: { targetCents: 100000, savedCents: 25000 } } },
    } } }]);
  });
});
