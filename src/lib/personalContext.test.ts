import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { buildPortraitFacts, heavyFeelingToday, nextGoalSteps, unlockedMoments, type PortraitData } from "./personalContext";
import { EMPTY_COPILOT_PROFILE, selectCopilotActions } from "./copilotProfile";
import { helpNow } from "./helpNow";

const NOW = new Date(2026, 11, 28, 15, 0);
const EMPTY: PortraitData = {
  feelings: [], goals: [], habits: [], habitChecks: [], victories: [], timeline: null,
  parcoursDone: 0, weekReviews: [], profile: null, energyDrains: [],
};

describe("Mon portrait : rien d'inventé", () => {
  it("reste vide quand rien n'est renseigné", () => {
    expect(buildPortraitFacts(EMPTY, NOW).isEmpty).toBe(true);
  });

  it("ne restitue que ce qui est enregistré", () => {
    const facts = buildPortraitFacts({
      ...EMPTY,
      goals: [{ id: "g1", title: "Marcher", kind: "reussite", done: true, achieved_at: "2026-12-20T10:00:00Z", steps: [] }],
      feelings: [{ id: "epuisee", at: "2026-12-27T10:00:00Z" }, { id: "epuisee", at: "2026-12-26T10:00:00Z" }],
    }, NOW);
    expect(facts.resources.map((g) => g.lines)).toEqual([["Marcher"]]);
    expect(facts.evolutions.map((g) => g.lines)).toEqual([["Épuisée · 2 fois"]]);
    expect(facts.needs).toEqual([]);
  });
});

describe("Copilote : contexte réel, rythme respecté", () => {
  const items = [
    { id: "long", source: "tache", label: "Trier", minutes: 30, domain: null, weight: 4 },
    { id: "court", source: "tache", label: "Appeler", minutes: 5, domain: null, weight: 4 },
    { id: "urgent", source: "tache", label: "Dossier", minutes: 30, domain: null, weight: 1 },
  ];
  const ids = (heavyToday: boolean, brainState: "go" | null) =>
    selectCopilotActions(items, { brainState, skipped: new Set(), profile: EMPTY_COPILOT_PROFILE, heavyToday }).map((i) => i.id);

  it("une fatigue notée aujourd'hui écarte le long non urgent, jamais l'urgent", () => {
    expect(ids(true, null)).toEqual(["urgent", "court"]);
  });

  it("l'état choisi à la main l'emporte sur l'émotion notée", () => {
    expect(ids(true, "go")).toContain("long");
  });

  it("seule une note d'aujourd'hui compte", () => {
    expect(heavyFeelingToday([{ id: "epuisee", at: new Date(2026, 11, 27, 9).toISOString() }], NOW)).toBeNull();
    expect(heavyFeelingToday([{ id: "epuisee", at: new Date(2026, 11, 28, 9).toISOString() }], NOW)).toBe("Épuisée");
  });

  it("ne propose que les étapes écrites et pas encore cochées", () => {
    expect(nextGoalSteps([
      { id: "a", title: "Sans étape", done: false, steps: [] },
      { id: "b", title: "Marcher", done: false, steps: [{ t: "Sortir", done: true }, { t: "10 minutes", done: false }] },
    ])).toEqual([{ id: "b", title: "Marcher", step: "10 minutes" }]);
  });

  it("ne redemande pas une émotion déjà notée aujourd'hui", () => {
    const result = helpNow("je suis fatigue", { family: [], contacts: [], supports: [], next: null, feelingNoted: true });
    expect(result.type === "answer" && result.others.map((o) => o.label)).toEqual(["Écrire dans mon journal"]);
  });
});

describe("Mes petits moments", () => {
  it("se déduisent des données du compte", () => {
    const none = { journal: 0, emotions: 0, emotionDays: 0, supports: 0, children: 0, appointments: 0, goalsReached: 0 };
    expect(unlockedMoments(none)).toEqual([]);
    expect(unlockedMoments({ ...none, emotions: 3, emotionDays: 2 })).toEqual(["first_emotion"]);
  });
});
