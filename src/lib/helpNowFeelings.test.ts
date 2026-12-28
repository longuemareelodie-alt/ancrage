import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ rows: {} as Record<string, any[]>, failed: "", calls: [] as any[], from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mock.from } }));
import { feelingDayBounds, fetchFeelingNotedToday } from "./personalContext";
import { helpNow } from "./helpNow";

const now = new Date(2026, 11, 28, 14);
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour).toISOString();
const mood = (day = 28) => ({ id: "m", user_id: "a", updated_at: at(day), response_date: at(day).slice(0, 10) });
beforeEach(() => {
  mock.rows = { emotion_checkins: [], mood_responses: [] }; mock.failed = ""; mock.calls = [];
  mock.from.mockImplementation((table: string) => {
    let rows = [...mock.rows[table]];
    const chain: any = { select: () => chain, limit: () => chain };
    for (const method of ["eq", "gte", "lt", "lte"]) chain[method] = (field: string, value: string) => {
      mock.calls.push({ table, method, field, value });
      rows = rows.filter(r => method === "eq" ? r[field] === value : method === "gte" ? r[field] >= value : method === "lt" ? r[field] < value : r[field] <= value);
      return chain;
    };
    chain.then = (resolve: any, reject: any) => Promise.resolve({ data: rows, error: mock.failed === table ? new Error("read failed") : null }).then(resolve, reject);
    return chain;
  });
});

describe("Aide immédiate : deux chemins enregistrés, un seul état de présence", () => {
  it.each(["emotion_checkins", "mood_responses"])("ne redemande pas une émotion depuis %s", async table => {
    mock.rows[table] = table === "mood_responses" ? [mood()] : [{ id: "e", user_id: "a", created_at: at(28) }];
    const feelingNoted = await fetchFeelingNotedToday("a", now);
    expect(feelingNoted).toBe(true);
    const result = helpNow("je suis fatigue", { family: [], contacts: [], supports: [], next: null, feelingNoted });
    expect(result.type === "answer" && result.others.map(o => o.label)).toEqual(["Écrire dans mon journal"]);
  });
  it("ne duplique pas les options si les deux chemins sont remplis", async () => {
    mock.rows.emotion_checkins = [{ id: "e", user_id: "a", created_at: at(28) }];
    mock.rows.mood_responses = [mood()];
    expect(await fetchFeelingNotedToday("a", now)).toBe(true);
  });
  it("ignore hier, demain et les anciens jours modifiés aujourd’hui", async () => {
    mock.rows.emotion_checkins = [27, 29].map(day => ({ id: "e", user_id: "a", created_at: at(day) }));
    mock.rows.mood_responses = [mood(27), mood(29), { ...mood(), response_date: "2026-12-20" }];
    expect(await fetchFeelingNotedToday("a", now)).toBe(false);
  });
  it("isole le compte et ne consulte aucun cache local", async () => {
    mock.rows.mood_responses = [{ ...mood(), user_id: "b" }];
    expect(await fetchFeelingNotedToday("a", now)).toBe(false);
    expect(mock.calls.filter(c => c.field === "user_id")).toEqual([
      { table: "emotion_checkins", method: "eq", field: "user_id", value: "a" },
      { table: "mood_responses", method: "eq", field: "user_id", value: "a" },
    ]);
  });
  it("reprend le choix explicite de passer après suppression du ressenti", async () => {
    mock.rows.mood_responses = [mood()];
    expect(await fetchFeelingNotedToday("a", now)).toBe(true);
    mock.rows.mood_responses = [];
    expect(await fetchFeelingNotedToday("a", now)).toBe(false);
  });
  it("reconnaît une saisie après minuit local même si sa date UTC est la veille", async () => {
    const justAfterMidnight = new Date(2026, 11, 28, 0, 15);
    mock.rows.mood_responses = [{ ...mood(), updated_at: justAfterMidnight.toISOString(), response_date: justAfterMidnight.toISOString().slice(0, 10) }];
    expect(await fetchFeelingNotedToday("a", justAfterMidnight)).toBe(true);
  });
  it("inclut le début du jour et exclut exactement le début du lendemain", async () => {
    const day = feelingDayBounds(now);
    mock.rows.emotion_checkins = [{ id: "e", user_id: "a", created_at: day.start }];
    expect(await fetchFeelingNotedToday("a", now)).toBe(true);
    mock.rows.emotion_checkins = [{ id: "e", user_id: "a", created_at: day.end }];
    expect(await fetchFeelingNotedToday("a", now)).toBe(false);
  });
  it.each(["emotion_checkins", "mood_responses"])("signale l’échec de %s, même si l’autre chemin est rempli", async table => {
    mock.rows.mood_responses = [mood()]; mock.failed = table;
    await expect(fetchFeelingNotedToday("a", now)).rejects.toThrow("read failed");
  });
  it("utilise les bornes locales, y compris un changement d’heure", () => {
    const day = feelingDayBounds(now);
    expect(new Date(day.start).getHours()).toBe(0);
    expect(new Date(day.end).getDate()).toBe(29);
    const summerChange = feelingDayBounds(new Date(2026, 2, 29, 14));
    expect(new Date(summerChange.start).getHours()).toBe(0);
    expect(new Date(summerChange.end).getDate()).toBe(30);
  });
});