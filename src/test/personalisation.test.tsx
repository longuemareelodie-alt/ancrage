import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, any>;
const db: { profiles: Row[]; fail: boolean } = { profiles: [], fail: false };

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let patch: Row | null = null;
    const exec = () => {
      if (db.fail && patch) return { data: null, error: new Error("offline") };
      const rows = (table === "profiles" ? db.profiles : []).filter((r) => filters.every((f) => f(r)));
      if (patch) rows.forEach((r) => Object.assign(r, structuredClone(patch)));
      return { data: structuredClone(rows), error: null };
    };
    const one = async () => { const r = exec(); return { data: r.data?.[0] ?? null, error: r.error }; };
    const q: any = {
      select: () => q, order: () => q, limit: () => q,
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
      update: (p: Row) => ((patch = p), q),
      maybeSingle: one, single: one,
      then: (resolve: (v: unknown) => unknown) => Promise.resolve(exec()).then(resolve),
    };
    return q;
  };
  return { supabase: { from, auth: { getUser: async () => ({ data: { user: { id: "moi" } } }) } } };
});

const auth = { user: { id: "moi" } };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));

import {
  clearInterfacePrefs, getInterfacePrefs, interfaceRevision, publishInterfacePrefs, resetPreferences, saveInterfacePrefs,
} from "@/lib/interfacePrefs";
import { isSpaceActive, loadSpaces } from "@/lib/spaces";
import { readCopilotPreferences } from "@/lib/copilotProfile";
import { shortcutsFor, moveShortcut, DEFAULT_SHORTCUTS } from "@/data/shortcuts";
import Plus from "@/pages/hubs/Plus";
import MySpaceSettings from "@/components/settings/MySpaceSettings";

const stored = () => db.profiles[0];
const show = (node: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{node}</MemoryRouter></QueryClientProvider>);

beforeEach(() => {
  db.fail = false;
  db.profiles = [
    {
      user_id: "moi", active_spaces: ["sante", "business"], personalization_version: 1,
      personalization_prefs: { demarches: [{ id: "d" }], budget: { payDay: 5 }, copilot: { guidance: "contexte" } },
    },
    { user_id: "autre", personalization_prefs: { interface: { textSize: "xlarge" } } },
  ];
  clearInterfacePrefs();
});

describe("Personnalisation", () => {
  it("ne change rien tant que la personne n'a rien choisi", async () => {
    await loadSpaces();
    expect(getInterfacePrefs()).toMatchObject({ textSize: "normal", hiddenMenu: [], shortcuts: null, homeAdapted: false });
    expect(shortcutsFor(null).map((s) => s.id)).toEqual(DEFAULT_SHORTCUTS);
    expect(document.documentElement.hasAttribute("data-text-size")).toBe(false);
  });

  it("garde les choix d'une connexion à l'autre, sans toucher aux autres données ni aux autres comptes", async () => {
    await saveInterfacePrefs("moi", { textSize: "large" });
    await saveInterfacePrefs("moi", { contrast: true });
    clearInterfacePrefs();
    await loadSpaces();
    expect(getInterfacePrefs()).toMatchObject({ textSize: "large", contrast: true });
    expect(document.documentElement.getAttribute("data-text-size")).toBe("large");
    expect(stored().personalization_prefs.budget).toEqual({ payDay: 5 });
    expect(db.profiles[1].personalization_prefs).toEqual({ interface: { textSize: "xlarge" } });
  });

  it("garde deux réglages touchés coup sur coup", async () => {
    await Promise.all([saveInterfacePrefs("moi", { contrast: true }), saveInterfacePrefs("moi", { reduceMotion: true })]);
    expect(stored().personalization_prefs.interface).toMatchObject({ contrast: true, reduceMotion: true });
  });

  it("annule à l'écran un réglage qui n'a pas pu être enregistré", async () => {
    db.fail = true;
    await expect(saveInterfacePrefs("moi", { textSize: "large" })).rejects.toThrow();
    expect(getInterfacePrefs().textSize).toBe("normal");
  });

  it("ignore une lecture plus ancienne qu'un réglage", async () => {
    const readAt = interfaceRevision();
    await saveInterfacePrefs("moi", { textSize: "large" });
    publishInterfacePrefs({}, readAt);
    expect(getInterfacePrefs().textSize).toBe("large");
  });

  it("ignore aussi une lecture lancée pendant que le réglage s'enregistre", async () => {
    const saving = saveInterfacePrefs("moi", { reduceMotion: true });
    publishInterfacePrefs({}, interfaceRevision());
    expect(getInterfacePrefs().reduceMotion).toBe(true);
    await saving;
  });

  it("ne suggère plus un module rangé du menu, sans modifier les espaces choisis", async () => {
    await loadSpaces();
    expect(isSpaceActive("business")).toBe(true);
    await saveInterfacePrefs("moi", { hiddenMenu: ["business"] });
    expect(isSpaceActive("business")).toBe(false);
    expect(isSpaceActive("sante")).toBe(true);
    expect(stored().active_spaces).toEqual(["sante", "business"]);
  });

  it("n'active aucun espace en rallumant un module", async () => {
    await loadSpaces();
    await saveInterfacePrefs("moi", { hiddenMenu: ["organisation"] });
    await saveInterfacePrefs("moi", { hiddenMenu: [] });
    expect(isSpaceActive("organisation")).toBe(false);
  });

  it("réinitialise les préférences sans toucher aux données ni aux espaces", async () => {
    await saveInterfacePrefs("moi", { textSize: "large", hiddenMenu: ["budget"] });
    await resetPreferences("moi");
    expect(stored().personalization_prefs).toEqual({ demarches: [{ id: "d" }], budget: { payDay: 5 } });
    expect(stored().active_spaces).toEqual(["sante", "business"]);
    expect(getInterfacePrefs().textSize).toBe("normal");
  });

  it("ne retient que les types de suggestions que l'on peut éteindre", () => {
    expect(readCopilotPreferences({ copilot: { muted: ["habitude", "rdv", "tache"], tone: "direct" } }))
      .toMatchObject({ muted: ["habitude"], tone: "direct" });
  });

  it("réordonne les raccourcis", () => {
    expect(moveShortcut(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
    expect(moveShortcut(["a", "b"], "a", -1)).toEqual(["a", "b"]);
  });

  it("range une carte du Menu depuis les réglages et permet de la retrouver", async () => {
    const settings = show(<MySpaceSettings />);
    fireEvent.click(screen.getByRole("switch", { name: "Budget" }));
    await waitFor(() => expect(stored().personalization_prefs.interface.hiddenMenu).toEqual(["budget"]));
    settings.unmount();
    show(<Plus />);
    expect(screen.queryByRole("link", { name: /Budget/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Coffre-fort/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Tous mes espaces/ })).toBeInTheDocument();
  });
});
