import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, renderHook, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

/** Fausse base : mémorise les tables lues et applique les mises à jour du profil. */
const db = vi.hoisted(() => ({
  rows: {} as Record<string, any>,
  read: [] as string[],
  exported: [] as any[],
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    let patch: Record<string, unknown> | null = null;
    let single = false;
    const run = () => {
      if (patch) {
        db.rows[table] = { ...db.rows[table], ...patch };
        return { data: [{ user_id: "u1" }], error: null };
      }
      db.read.push(table);
      return { data: db.rows[table] ?? (single ? null : []), error: null };
    };
    const builder: any = new Proxy({}, {
      get(_t, prop) {
        if (prop === "then") return (ok: any, ko: any) => Promise.resolve(run()).then(ok, ko);
        if (prop === "update") return (value: Record<string, unknown>) => { patch = value; return builder; };
        if (prop === "maybeSingle") return () => { single = true; return builder; };
        return () => builder;
      },
    });
    return builder;
  };
  return { supabase: { from, auth: { getUser: () => Promise.resolve({ data: { user: { id: "u1" } }, error: null }) } } };
});
vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "u1" };
  return { useAuth: () => ({ user }) };
});
vi.mock("@/hooks/useCopilotProfile", () => {
  const profile = { caregiverRole: null, challenges: [], organizationGoals: [], personalGoals: [], preferences: { availableMinutes: null, guidance: "essentiel" } };
  return { useCopilotProfile: () => ({ profile }) };
});
vi.mock("@/lib/exportLivreReconstructionPdf", () => ({ exportLivreReconstructionPdf: (chapters: unknown) => db.exported.push(chapters) }));

import LivreReconstruction from "@/pages/LivreReconstruction";
import FriseEvolution from "@/pages/FriseEvolution";
import { useNextAction } from "@/hooks/useNextAction";
import { buildPath, fetchDayContext, fetchPathData, type PathData } from "@/lib/personalContext";

const PATH: PathData = {
  feelings: [{ id: "epuisee", at: "2026-12-10T10:00:00Z" }],
  achieved: [{ id: "g1", title: "Marcher", achieved_at: "2026-12-12T10:00:00Z" }],
  habits: [{ id: "h1", name: "Boire de l'eau" }],
  habitChecks: [{ habit_id: "h1", day: "2026-12-12" }, { habit_id: "h1", day: "2026-11-03" }],
  parcoursDone: [],
  weekReviews: [],
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => {
  db.rows = {};
  db.read = [];
  db.exported = [];
});
afterEach(cleanup);

describe("Mon chemin : des faits enregistrés, mois par mois", () => {
  it("résume chaque mois, du plus récent au plus ancien, sans analyse", () => {
    const months = buildPath(PATH);
    expect(months.map((m) => m.key)).toEqual(["2026-12", "2026-11"]);
    expect(months[0].lines).toEqual(["Réussite le 12 décembre : Marcher", "Boire de l'eau : coché 1 fois", "Ressentis notés : Épuisée · 1 fois"]);
  });

  it("la frise ne montre que les progrès", () => {
    expect(buildPath(PATH, { progressOnly: true }).flatMap((m) => m.lines).join()).not.toContain("Ressentis");
  });

  it("ni le chemin ni la frise ne lisent le journal", async () => {
    await fetchPathData("u1");
    render(<FriseEvolution />, { wrapper });
    expect(await screen.findByText("Mes progrès notés")).toBeInTheDocument();
    expect(db.read).toContain("personal_goals");
    expect(db.read).not.toContain("private_journal_entries");
  });
});

describe("Émotions, habitudes et objectifs", () => {
  it("rapproche seulement ce qui a été fait le même jour", async () => {
    db.rows.habits = [{ id: "h1", name: "Boire de l'eau" }];
    db.rows.habit_checks = [{ habit_id: "h1", day: "2026-12-12" }];
    db.rows.personal_goals = [{ title: "Marcher", achieved_at: "2026-12-12T09:00:00Z" }];
    const context = await fetchDayContext("u1", ["2026-12-12T18:00:00Z", "2026-12-11T18:00:00Z"]);
    expect(context).toEqual({ "2026-12-12": ["Boire de l'eau", "Réussite : Marcher"] });
  });
});

describe("Copilote : espace « Moi » masqué", () => {
  const MOI_TABLES = ["habits", "habit_checks", "emotion_checkins", "mood_responses", "personal_goals"];
  const run = async (spaces: string[]) => {
    db.rows.profiles = { active_spaces: spaces, personalization_version: 1 };
    const { result } = renderHook(() => useNextAction(null), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
  };

  it("n'en lit ni les habitudes, ni les émotions, ni les objectifs", async () => {
    await run(["famille"]);
    expect(db.read.filter((t) => MOI_TABLES.includes(t))).toEqual([]);
  });

  it("les utilise quand l'espace est affiché", async () => {
    await run(["moi"]);
    expect(MOI_TABLES.every((t) => db.read.includes(t))).toBe(true);
  });
});

describe("Livre : anciennes relectures de l'IA", () => {
  it("les signale, et ne montre ni n'exporte une relecture masquée", async () => {
    db.rows.private_journal_entries = [{ id: "e1", prompt_key: null, content: "Ma page", created_at: "2026-06-10T10:00:00Z" }];
    db.rows.transformation_portraits = [{ id: "p1", year: 2026, month: 6, overcome: "Ancien texte", developing: "—", new_strengths: "—", becoming: "—" }];
    db.rows.profiles = { first_name: "Élodie", personalization_prefs: { copilot: { availableMinutes: 10 } } };
    render(<LivreReconstruction />, { wrapper });

    expect(await screen.findByText(/Interprétation de l'IA/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Masquer cette relecture" }));
    expect(await screen.findByRole("button", { name: "Réafficher la relecture de l'IA" })).toBeInTheDocument();
    expect(screen.queryByText("Ancien texte")).not.toBeInTheDocument();
    expect(db.rows.profiles.personalization_prefs).toMatchObject({ copilot: { availableMinutes: 10 }, portrait: { hidden: ["ai:p1"] } });

    fireEvent.click(screen.getByRole("button", { name: /Télécharger en PDF/ }));
    expect(db.exported[0][0].portrait).toBeUndefined();
    expect(db.exported[0][0].entries).toHaveLength(1);
  });
});
