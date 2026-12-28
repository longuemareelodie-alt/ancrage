import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** Fausse base : mémorise les tables lues et applique les mises à jour du profil. */
const db = vi.hoisted(() => ({
  rows: {} as Record<string, any>,
  read: [] as string[],
  invoked: [] as string[],
  failUpdate: false,
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    let patch: Record<string, unknown> | null = null;
    let single = false;
    const run = () => {
      if (patch) {
        if (db.failUpdate) return { data: null, error: new Error("hors ligne") };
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
  return { supabase: { from, functions: { invoke: (name: string) => { db.invoked.push(name); return Promise.resolve({ data: null, error: null }); } } } };
});
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

import PortraitTransformation from "@/pages/PortraitTransformation";
import { buildPortraitFacts, fetchPortraitData, type PortraitData } from "@/lib/personalContext";
import {
  applyPortraitPrefs, buildPortraitLeads, correctItem, hideItem, readPortraitPrefs, savePortraitPrefs,
} from "@/lib/portrait";

const NOW = new Date(2026, 11, 28, 15, 0);
const NONE = { hidden: [], corrections: {} };

const DATA: PortraitData = {
  feelings: [{ id: "epuisee", at: new Date(2026, 11, 28, 9).toISOString() }],
  goals: [{ id: "g1", title: "Marcher", kind: "reussite", done: false, achieved_at: null, steps: [{ t: "Sortir 10 minutes", done: false }] }],
  habits: [], habitChecks: [], timeline: null, parcoursDone: 0, weekReviews: [],
  profile: { challenges: ["tete-pleine"], organization_goal: [], preferred_needs: [], personalization_prefs: {} },
  energyDrains: [], todayPriorities: ["Appeler l'école"], activeSpaces: ["moi", "famille", "organisation"],
};

const shown = (data: PortraitData, prefs = NONE as ReturnType<typeof readPortraitPrefs>) => {
  const { sections, hidden } = applyPortraitPrefs(buildPortraitFacts(data, NOW), prefs);
  const texts = Object.values(sections).flatMap((groups) => groups.flatMap((g) => g.items.map((i) => i.text)));
  return { sections, hidden, texts, leads: buildPortraitLeads(data, sections, prefs, NOW) };
};

beforeEach(() => {
  db.read = [];
  db.invoked = [];
  db.failUpdate = false;
  db.rows = {
    profiles: {
      challenges: ["tete-pleine"], organization_goal: [], preferred_needs: [],
      personalization_prefs: { copilot: { availableMinutes: 10 }, situations: ["Sortie d'école"] },
      active_spaces: [], personalization_version: 0,
    },
  };
});
afterEach(cleanup);

describe("Mon portrait : confidentialité", () => {
  it("ne lit jamais le journal privé", async () => {
    await fetchPortraitData("u1", NOW);
    expect(db.read).toContain("personal_goals");
    expect(db.read).not.toContain("private_journal_entries");
  });

  it("ne lit ni n'utilise ce que contient un espace masqué", async () => {
    db.rows.profiles = { ...db.rows.profiles, active_spaces: ["famille"], personalization_version: 1 };
    await fetchPortraitData("u1", NOW);
    expect(db.read).toEqual(["profiles"]);

    const { texts } = shown({ ...DATA, activeSpaces: ["famille"] });
    expect(texts).not.toContain("Marcher");
    expect(texts).not.toContain("Appeler l'école");
  });
});

describe("Mon portrait : déclaré, relevé, et rien d'inventé", () => {
  it("indique l'origine de chaque information", () => {
    const { sections } = shown(DATA);
    expect(sections.needs.find((g) => g.heading === "Ce qui te pèse")?.origin).toBe("declare");
    expect(sections.evolutions.find((g) => g.heading.startsWith("Ressentis"))?.origin).toBe("releve");
    expect(sections.resources).toEqual([]);
  });

  it("ne suggère rien quand rien n'est renseigné", () => {
    const empty = { ...DATA, feelings: [], goals: [], profile: null, todayPriorities: [] };
    expect(shown(empty).leads).toEqual([]);
  });

  it("propose au plus trois pistes, chacune avec sa raison tirée des notes", () => {
    const { leads } = shown(DATA);
    expect(leads).toHaveLength(3);
    expect(leads.every((l) => l.why)).toBe(true);
    expect(leads[1].text).toContain("Sortir 10 minutes");
  });
});

describe("Mon portrait : corriger et masquer", () => {
  it("une information masquée disparaît et ne produit plus de piste", () => {
    const prefs = hideItem(NONE, "challenge:tete-pleine");
    const result = shown(DATA, prefs);
    expect(result.hidden.map((h) => h.key)).toEqual(["challenge:tete-pleine"]);
    expect(result.leads.map((l) => l.key)).not.toContain("lead:vider");
  });

  it("la correction remplace le texte sans toucher aux données, et signale un changement", () => {
    const prefs = correctItem(NONE, "open:g1", "Bouger un peu", "Marcher");
    expect(shown(DATA, prefs).texts).toContain("Bouger un peu");
    expect(shown(DATA, prefs).leads.some((l) => l.why.includes("Bouger un peu"))).toBe(true);
    expect(DATA.goals[0].title).toBe("Marcher");

    const renamed = { ...DATA, goals: [{ ...DATA.goals[0], title: "Courir" }] };
    const item = shown(renamed, prefs).sections.needs.flatMap((g) => g.items).find((i) => i.key === "open:g1");
    expect(item).toMatchObject({ text: "Bouger un peu", original: "Courir", changed: true });
  });

  it("conserve les autres préférences du profil à l'enregistrement", async () => {
    await savePortraitPrefs("u1", (p) => hideItem(p, "x"));
    expect(db.rows.profiles.personalization_prefs).toEqual({
      copilot: { availableMinutes: 10 }, situations: ["Sortie d'école"], portrait: { hidden: ["x"], corrections: {} },
    });
  });
});

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <PortraitTransformation />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("Écran Mon portrait", () => {
  it("affiche les cinq rubriques et ne lance aucune lecture du journal par l'IA", async () => {
    renderPage();
    for (const title of ["Mes ressources", "Mon fonctionnement", "Mes évolutions", "Mes besoins actuels", "Mes prochaines pistes"]) {
      expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: /générer/i })).not.toBeInTheDocument();
    expect(db.invoked).toEqual([]);
    expect(db.read).not.toContain("private_journal_entries");
  });

  it("garde les anciennes relectures, signalées comme interprétation de l'IA et masquables", async () => {
    db.rows.transformation_portraits = [
      { id: "p1", year: 2026, month: 6, overcome: "Ancien texte", developing: "—", new_strengths: "—", becoming: "—" },
    ];
    renderPage();
    expect(await screen.findByText("Interprétation de l'IA")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Masquer cette relecture" }));
    expect(await screen.findByRole("button", { name: "Réafficher la relecture de juin 2026" })).toBeInTheDocument();
    expect(screen.queryByText("Ancien texte")).not.toBeInTheDocument();
    expect(db.rows.transformation_portraits).toHaveLength(1);
  });

  it("masque puis réaffiche une information", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Masquer : Sortie d'école" }));
    const restore = await screen.findByRole("button", { name: "Réafficher : Sortie d'école" });
    expect(screen.queryByRole("button", { name: "Masquer : Sortie d'école" })).not.toBeInTheDocument();
    fireEvent.click(restore);
    expect(await screen.findByRole("button", { name: "Masquer : Sortie d'école" })).toBeInTheDocument();
  });

  it("garde la saisie ouverte si la correction n'est pas enregistrée", async () => {
    db.failUpdate = true;
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Corriger : 10 min disponibles" }));
    const input = screen.getByRole("textbox", { name: "Ta correction pour : 10 min disponibles" });
    fireEvent.change(input, { target: { value: "Un quart d'heure" } });
    const form = input.closest("form")!;
    fireEvent.click(within(form).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(within(form).getByRole("button", { name: "Enregistrer" })).toBeEnabled());
    expect(input).toHaveValue("Un quart d'heure");

    db.failUpdate = false;
    fireEvent.click(within(form).getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Un quart d'heure")).toBeInTheDocument();
    expect(screen.getByText("Corrigé par toi")).toBeInTheDocument();
  });
});
