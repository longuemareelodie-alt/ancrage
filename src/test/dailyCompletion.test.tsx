import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
const m = vi.hoisted(() => ({ from: vi.fn(), help: vi.fn(), failed: false, deferred: null as null | Promise<unknown> }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "fictional-account" } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: m.from } }));
vi.mock("@/hooks/useVoiceDictation", () => ({ useVoiceDictation: () => ({ status: "idle", start: vi.fn(), stop: vi.fn() }) }));
vi.mock("@/lib/helpNow", () => ({ helpNow: m.help }));
import Statistiques from "@/pages/Statistiques";
import HelpNowBlock from "@/components/pulse/HelpNowBlock";
const selects: Record<string, string> = {};
const ranges: Record<string, Record<string, string>> = {};
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  m.failed = false; m.deferred = null; vi.clearAllMocks();
  m.from.mockImplementation((table: string) => {
    const chain: any = {};
    chain.select = vi.fn((fields: string) => { selects[table] = fields; return chain; });
    for (const method of ["eq", "gte", "lt", "lte", "order", "limit"]) chain[method] = vi.fn((column: string, value: string) => { if (method === "gte" || method === "lte") { ranges[table] ??= {}; ranges[table][method + ":" + column] = value; } return chain; });
    chain.then = (resolve: any, reject: any) => (m.deferred ?? Promise.resolve({ data: table === "appointments" ? [{ appointment_at: new Date().toISOString() }] : table === "todo_items" ? [{ done: true, created_at: new Date().toISOString() }] : table === "family_medical_profiles" ? [{ id: "child", first_name: "Léa" }] : [], error: m.failed ? new Error("read failed") : null })).then(resolve, reject);
    return chain;
  });
  m.help.mockReturnValue({ type: "question", question: "Pour qui ?", choices: [] });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
function show(element: React.ReactNode) {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{element}</MemoryRouter></QueryClientProvider>);
}
it("statistics reads existing fields and counts completed tasks and health appointments", async () => {
  show(<Statistiques />);
  await screen.findByText("Rendez-vous santé");
  expect(screen.getByText("1/1")).toBeInTheDocument();
  expect(selects.appointments).toBe("appointment_at");
  expect(selects.todo_items).toBe("done,created_at");
  expect(selects.agenda_events).toBe("created_at,event_date");
  expect(selects.emotion_checkins).toBe("emotion,created_at");
});
it("statistics does not turn a failed read into zero", async () => {
  m.failed = true; show(<Statistiques />);
  await screen.findByRole("alert");
  expect(screen.queryByText("Rendez-vous santé")).not.toBeInTheDocument();
  m.failed = false; fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  await screen.findByText("Rendez-vous santé");
});
it("help waits for the family context before matching", async () => {
  let complete!: (v: unknown) => void;
  m.deferred = new Promise(resolve => { complete = resolve; });
  show(<HelpNowBlock next={null} />);
  fireEvent.click(screen.getByRole("button", { name: "Écrire" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Léa refuse de partir" } });
  expect(screen.getByRole("button", { name: "M'aider" })).toBeDisabled();
  complete({ data: [{ id: "child", first_name: "Léa" }], error: null });
  await waitFor(() => expect(screen.getByRole("button", { name: "M'aider" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "M'aider" }));
  await waitFor(() => expect(m.help).toHaveBeenCalledWith("Léa refuse de partir", expect.objectContaining({ family: [{ id: "child", first_name: "Léa" }] })));
});
it("help refuses a suggestion from missing context and offers retry", async () => {
  m.failed = true; show(<HelpNowBlock next={null} />);
  fireEvent.click(screen.getByRole("button", { name: "Écrire" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Léa refuse de partir" } });
  await screen.findByRole("alert");
  expect(screen.getByRole("button", { name: "M'aider" })).toBeDisabled();
  expect(m.help).not.toHaveBeenCalled();
  m.failed = false; fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "M'aider" })).toBeEnabled());
});

it("health count covers the last ninety days, not future appointments", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-13T07:00:00.000Z"));
  show(<Statistiques />);
  await screen.findByText("Rendez-vous santé");
  expect(ranges.appointments).toEqual({ "gte:appointment_at": "2026-09-14T07:00:00.000Z", "lte:appointment_at": "2026-12-13T07:00:00.000Z" });
});
