import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { renderHook, waitFor, cleanup, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTodayFeed } from "@/hooks/useTodayFeed";
import { emitPulseChange } from "@/lib/pulseBus";

const m = vi.hoisted(() => ({ uid: "account-a", failed: false, from: vi.fn(), filters: [] as { table: string; field: string; value: unknown }[] }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: m.uid } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: m.from, auth: { getUser: async () => ({ data: { user: { id: m.uid } } }) } } }));

beforeEach(() => {
  m.uid = "account-a"; m.failed = false; m.filters = []; m.from.mockClear();
  m.from.mockImplementation((table: string) => {
    let head = false;
    const chain: any = {};
    chain.select = (_fields: string, options?: { head?: boolean }) => { head = !!options?.head; return chain; };
    for (const method of ["eq", "gte", "lt", "lte", "order"]) chain[method] = (field: string, value: unknown) => { m.filters.push({ table, field, value }); return chain; };
    chain.maybeSingle = () => chain;
    chain.then = (resolve: any, reject: any) => Promise.resolve({
      data: head ? null : table === "daily_planner" ? { priorities: [{ text: "Appeler l’école", done: false }, { text: "Fait", done: true }] } : table === "profiles" ? { first_name: m.uid } : [],
      count: table === "appointments" ? 3 : table === "habit_checks" ? 2 : 1,
      error: m.failed && table === "personal_goals" ? new Error("unavailable") : null,
    }).then(resolve, reject);
    return chain;
  });
});
afterEach(cleanup);
function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useTodayFeed(), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}
it("réunit les compteurs serveur et seulement les priorités non terminées du compte", async () => {
  const hook = show();
  await waitFor(() => expect(hook.result.current.summary).toMatchObject({ commitments: 4, tasksDone: 1, habitsDone: 2, goals: 1 }));
  expect(hook.result.current.now.map((item) => item.label)).toEqual(["Appeler l’école"]);
  for (const table of ["appointments", "agenda_events", "todo_items", "habit_checks", "habits", "personal_goals", "daily_planner"]) expect(m.filters).toContainEqual({ table, field: "user_id", value: "account-a" });
  expect(m.filters.some((filter) => filter.table === "todo_items" && filter.field === "due_date")).toBe(true);
});
it("une erreur ne devient pas un zéro et le bouton de reprise recharge la synthèse", async () => {
  m.failed = true; const hook = show();
  await waitFor(() => expect(hook.result.current.summaryError).toBe(true));
  expect(hook.result.current.summary).toBeUndefined();
  m.failed = false; act(() => hook.result.current.reload());
  await waitFor(() => expect(hook.result.current.summary?.goals).toBe(1));
});
it("le signal partagé rafraîchit les avancées sans écrire de donnée", async () => {
  const hook = show(); await waitFor(() => expect(hook.result.current.summary).toBeDefined());
  const before = m.from.mock.calls.length;
  act(() => emitPulseChange());
  await waitFor(() => expect(m.from.mock.calls.length).toBeGreaterThan(before));
});
it("changer de compte ne réutilise pas la synthèse précédente", async () => {
  const hook = show(); await waitFor(() => expect(hook.result.current.summary).toBeDefined());
  m.uid = "account-b"; hook.rerender();
  expect(hook.result.current.summary).toBeUndefined();
  expect(hook.result.current.firstName).toBe("");
  await waitFor(() => expect(hook.result.current.firstName).toBe("account-b"));
  expect(m.filters).toContainEqual({ table: "daily_planner", field: "user_id", value: "account-b" });
});