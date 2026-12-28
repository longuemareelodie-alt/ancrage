import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  appendQuestion, appointmentQuestions, buildWellbeingDays, findSameMedication, isDuplicateAppointment,
  readWellbeing, upcomingHealth, wellbeingTrends, withSleep,
} from "@/lib/health";
import type { FamilyData } from "@/lib/familyOverview";

const db = vi.hoisted(() => ({
  rows: {} as Record<string, any>,
  writes: [] as { table: string; op: string; payload?: any; filters: [string, unknown][] }[],
  reads: [] as string[],
  moi: true,
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    let op = "select";
    let payload: unknown;
    let single = false;
    const filters: [string, unknown][] = [];
    const chain: any = {};
    ["select", "order", "gte", "lte", "lt", "not", "is", "in", "range", "limit"].forEach((m) => { chain[m] = () => chain; });
    chain.eq = (column: string, value: unknown) => { filters.push([column, value]); return chain; };
    chain.maybeSingle = () => { single = true; return chain; };
    ["insert", "update", "upsert", "delete"].forEach((m) => { chain[m] = (p?: unknown) => { op = m; payload = p; return chain; }; });
    chain.then = (resolve: any, reject: any) => {
      if (op === "select") db.reads.push(table);
      else db.writes.push({ table, op, payload, filters });
      const data = op !== "select" ? [{ user_id: "moi" }] : db.rows[table] ?? (single ? null : []);
      return Promise.resolve({ data, error: null }).then(resolve, reject);
    };
    return chain;
  };
  return { supabase: { from } };
});
// Même objet à chaque rendu, comme le vrai contexte : sinon les écrans relisent en boucle.
vi.mock("@/contexts/AuthContext", () => {
  const auth = { user: { id: "moi" }, isPaid: true };
  return { useAuth: () => auth };
});
vi.mock("@/lib/spaces", async (original) => ({
  ...(await original<typeof import("@/lib/spaces")>()),
  loadSpaces: async () => ({}),
  isSpaceActive: (id: string) => (id === "moi" ? db.moi : true),
}));
vi.mock("@/components/hub/HubShell", () => ({
  default: ({ title, children }: any) => <main><h1>{title}</h1>{children}</main>,
  HubSection: ({ title }: any) => <h2>{title}</h2>,
}));
vi.mock("@/components/SectionBlock", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("@/components/VoiceDictationButton", () => ({ default: () => null }));

import SanteBienEtre from "@/pages/SanteBienEtre";
import SanteMedicaments from "@/pages/SanteMedicaments";
import SanteRendezVous from "@/pages/SanteRendezVous";
import { healthSearch } from "@/components/sante/HealthOverview";

const wrap = (node: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{node}</MemoryRouter>
  </QueryClientProvider>
);

describe("Santé : règles", () => {
  it("retire une nuit vidée et ignore les valeurs inconnues", () => {
    const prefs = readWellbeing({ wellbeing: { sleep: { "2026-03-01": { quality: "génial", hours: 99 }, "2026-03-02": { hours: 7 } } } });
    expect(prefs.sleep).toEqual({ "2026-03-02": { hours: 7 } });
    expect(withSleep(prefs, "2026-03-02", {}).sleep).toEqual({});
  });

  it("compte les évolutions sans comparer quand il y a trop peu de jours", () => {
    const days = buildWellbeingDays({
      today: "2026-03-28", sleep: {}, feelings: [], habits: [{ day: "2026-03-05", name: "Eau" }],
      energy: [{ day: "2026-03-28", state: "go" }, { day: "2026-03-27", state: "ko" }, { day: "2026-03-05", state: "go" }],
    });
    expect(days).toHaveLength(3);
    expect(wellbeingTrends(days, "2026-03-28")).toEqual([
      { key: "energy", text: "Énergie « GO » ou « Moyen » : 1 jour sur 2 notés ces 14 derniers jours." },
    ]);
  });

  it("ne garde que les rendez-vous santé à venir, sans doublon", () => {
    const at = new Date(2026, 2, 10, 9, 0).toISOString();
    const event = (id: string, category: string, title: string) =>
      ({ id, title, category, event_date: "2026-03-10", event_time: "09:00", description: null, location: null, reminder_offset_hours: 24 });
    const items = upcomingHealth([event("1", "santé", "Pédiatre"), event("2", "travail", "Réunion")],
      [{ id: "r", title: "pédiatre", appointment_at: at, location: null }], new Date(2026, 2, 9));
    expect(items.map((i) => i.title)).toEqual(["Pédiatre"]);
  });

  it("reconnaît un doublon pour la même personne seulement", () => {
    const list = [{ id: "a", title: "ORL", appointment_at: "2026-03-10T08:00:00Z", profile_id: "lea" }];
    expect(isDuplicateAppointment(list, { title: " orl ", appointment_at: "2026-03-10T08:00:00.000Z", profile_id: "lea" })).toBe(true);
    expect(isDuplicateAppointment(list, { title: "ORL", appointment_at: "2026-03-10T08:00:00Z", profile_id: "tom" })).toBe(false);
    expect(findSameMedication([{ name: "Sirop", profile_id: "lea", active: false }], "sirop", "lea")).toBeUndefined();
  });

  it("ajoute une question une seule fois, sans effacer les notes", () => {
    const once = appendQuestion("Apporter le carnet", "Quel suivi ?");
    expect(once).toBe("Apporter le carnet\n\nQuestions à poser :\n- Quel suivi ?");
    expect(appendQuestion(once, "Quel suivi ?")).toBe(once);
  });

  it("ne suggère jamais de diagnostic, d'arrêt ni de changement de dose", () => {
    const text = appointmentQuestions({ treatments: ["Sirop"], vaccines: [{ name: "DTP", due: "2026-03-01" }], difficultNights: 5 })
      .map((q) => q.text).join(" ");
    expect(text).not.toMatch(/arrêt|arrêter|diminuer|augmenter|dose|vous avez|trouble/i);
  });

  it("limite la recherche aux informations de santé", () => {
    const data = {
      uid: "moi", members: [], sharedUnavailable: false, vaccinations: [], medicalEvents: [], documents: [], contacts: [],
      medications: [], appointments: [],
      events: [{ id: "w", user_id: "moi", profile_id: null, title: "Bilan travail", event_date: "2026-03-10", category: "travail" }],
      vault: [{ id: "v", name: "Bilan bancaire", category: null, notes: null }],
    } as unknown as FamilyData;
    const past = [
      { id: "p", user_id: "moi", profile_id: null, title: "Bilan sanguin", appointment_at: "2025-03-10T08:00:00Z" },
      { id: "x", user_id: "autre", profile_id: null, title: "Bilan caché", appointment_at: "2025-03-10T08:00:00Z" },
    ] as unknown as FamilyData["appointments"];
    expect(healthSearch(data, past, "bilan").map((r) => [r.label, r.to])).toEqual([["Bilan sanguin", "/sante/rendez-vous?rdv=p"]]);
  });
});

describe("Santé : écrans", () => {
  beforeEach(() => { db.rows = {}; db.writes = []; db.reads = []; db.moi = true; });

  it("enregistre le sommeil sans toucher aux autres préférences du compte", async () => {
    db.rows.profiles = { personalization_prefs: { copilot: { availableMinutes: 10 } } };
    render(wrap(<SanteBienEtre />));
    fireEvent.click(await screen.findByRole("button", { name: "Bon" }));
    await waitFor(() => expect(db.writes).toHaveLength(1));
    const prefs = db.writes[0].payload.personalization_prefs;
    expect(prefs.copilot).toEqual({ availableMinutes: 10 });
    expect(Object.values(prefs.wellbeing.sleep)).toEqual([{ quality: "bon" }]);
    expect(db.writes[0].filters).toEqual([["user_id", "moi"]]);
  });

  it("ne lit ni ressentis ni habitudes quand « Moi » est masqué", async () => {
    db.moi = false;
    db.rows.profiles = { personalization_prefs: { wellbeing: { showHabits: true } } };
    render(wrap(<SanteBienEtre />));
    await screen.findByRole("region", { name: "Sommeil" });
    expect(screen.queryByRole("region", { name: "Ressenti" })).not.toBeInTheDocument();
    ["emotion_checkins", "mood_responses", "habits", "habit_checks", "daily_planner"].forEach((t) => expect(db.reads).not.toContain(t));
  });

  it("termine un suivi sans supprimer la fiche ni toucher au dosage", async () => {
    db.rows.medications = [{ id: "m1", name: "Sirop", dosage: "5 ml", frequency: "", schedule_times: [], active: true, notes: "", profile_id: null, start_date: null, end_date: "2020-01-01" }];
    render(wrap(<SanteMedicaments />));
    const sheet = await screen.findByRole("article", { name: "Sirop" });
    expect(sheet).toHaveTextContent("Non renseignée");
    expect(sheet).toHaveTextContent("Les rappels continuent tant que le suivi est actif.");
    fireEvent.click(within(sheet).getByRole("button", { name: "Terminer le suivi" }));
    expect(db.writes).toEqual([]);
    fireEvent.click(within(sheet).getByRole("button", { name: "Confirmer" }));
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(db.writes[0]).toMatchObject({ op: "update", payload: { active: false }, filters: [["id", "m1"], ["user_id", "moi"]] });
    expect(Object.keys(db.writes[0].payload)).toEqual(["active"]);
  });

  it("modifie un rendez-vous sans le recréer, et réarme les rappels s'il est déplacé", async () => {
    db.rows.appointments = [{ id: "r1", title: "ORL", appointment_at: new Date(2030, 0, 10, 9, 0).toISOString(), location: "", notes: "", profile_id: null }];
    render(wrap(<SanteRendezVous />));
    fireEvent.click(await screen.findByRole("button", { name: "Modifier ORL" }));
    fireEvent.change(document.querySelector('input[type="date"]')!, { target: { value: "2030-01-12" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(db.writes[0]).toMatchObject({ op: "update", payload: { reminder_24h_sent: false, reminder_1h_sent: false } });
    expect(db.writes[0].payload).not.toHaveProperty("profile_id");
  });
});
