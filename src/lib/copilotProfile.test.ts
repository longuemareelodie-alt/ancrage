import { describe, expect, it } from "vitest";
import {
  canSuggestHabits,
  EMPTY_COPILOT_PROFILE,
  readCopilotPreferences,
  readDayPriorities,
  selectCopilotActions,
  type RankableAction,
} from "./copilotProfile";

const action = (id: string, minutes: number, weight = 4, extra: Partial<RankableAction> = {}): RankableAction => ({
  id, source: "tache", label: id, minutes, domain: null, weight, ...extra,
});

const rank = (items: RankableAction[], profile = EMPTY_COPILOT_PROFILE) => selectCopilotActions(items, {
  brainState: "go", skipped: new Set(), profile,
});

describe("profil et suggestions du copilote", () => {
  it("sur une journée remplie garde un pas court, sans masquer les engagements fixes", () => {
    expect(selectCopilotActions([action("longue", 30), action("courte", 5), action("rdv", 30, 0, { source: "rdv" })], {
      brainState: "go", skipped: new Set(), profile: EMPTY_COPILOT_PROFILE, busyToday: true,
    }).map((item) => item.id)).toEqual(["rdv", "courte"]);
  });

  it("ne réintroduit pas une action longue quand l’émotion du jour appelle un pas court", () => {
    expect(selectCopilotActions([action("longue", 30)], {
      brainState: null, skipped: new Set(), profile: EMPTY_COPILOT_PROFILE, heavyToday: true,
    })).toEqual([]);
  });
  it("reprend les préférences enregistrées sans en inventer", () => {
    expect(readCopilotPreferences({ copilot: { availableMinutes: 10, guidance: "contexte" } }))
      .toEqual({ availableMinutes: 10, guidance: "contexte" });
    expect(readCopilotPreferences(null)).toEqual({ availableMinutes: null, guidance: "essentiel" });
  });

  it("respecte le temps disponible sans proposer une action trop longue", () => {
    const result = rank([action("longue", 30), action("courte", 5)], {
      ...EMPTY_COPILOT_PROFILE,
      preferences: { availableMinutes: 5, guidance: "essentiel" },
    });
    expect(result.map((item) => item.id)).toEqual(["courte"]);
  });

  it("ne remplit pas un créneau vide avec une action inventée", () => {
    expect(rank([action("trop-longue", 30)], {
      ...EMPTY_COPILOT_PROFILE,
      preferences: { availableMinutes: 5, guidance: "essentiel" },
    })).toEqual([]);
  });

  it("garde un rendez-vous du jour avant les préférences", () => {
    const result = rank([
      action("objectif personnel", 5, 4, { domain: "moi" }),
      action("rendez-vous", 20, 0, { source: "rdv" }),
    ], { ...EMPTY_COPILOT_PROFILE, organizationGoals: ["vider"] });
    expect(result[0].id).toBe("rendez-vous");
  });

  it("utilise les objectifs pour départager des actions de même urgence", () => {
    const result = rank([
      action("ranger la cuisine", 10, 4, { domain: "maison" }),
      action("préparer le dossier", 10, 4, { domain: "admin" }),
    ], { ...EMPTY_COPILOT_PROFILE, organizationGoals: ["documents"] });
    expect(result[0].id).toBe("préparer le dossier");
  });

  it("rapproche une action d'un objectif personnel déjà enregistré", () => {
    const result = rank([
      action("ranger", 10),
      action("marcher dix minutes", 10),
    ], { ...EMPTY_COPILOT_PROFILE, personalGoals: ["Marcher davantage"] });
    expect(result[0].id).toBe("marcher dix minutes");
  });

  it("reprend seulement les priorités du jour non terminées", () => {
    expect(readDayPriorities([
      { text: "Appeler l'école", done: false },
      { text: "Déjà faite", done: true },
      { text: "  ", done: false },
    ])).toEqual([{ text: "Appeler l'école", index: 0 }]);
  });

  it("n'ajoute pas d'habitude quand la journée est déjà chargée", () => {
    expect(canSuggestHabits("go", 3, 0)).toBe(false);
    expect(canSuggestHabits("go", 1, 1)).toBe(false);
    expect(canSuggestHabits("moyen", 1, 0)).toBe(true);
    expect(canSuggestHabits("ko", 0, 0)).toBe(false);
  });

  it("allège les tâches souples après un bilan épuisant sans masquer l’urgent", () => {
    const result = selectCopilotActions([
      action("longue", 30, 4), action("courte", 5, 4), action("urgente", 30, 1),
    ], {
      brainState: "go", skipped: new Set(), profile: EMPTY_COPILOT_PROFILE,
      previousReview: { mood: "Épuisée", intensity: null, tomorrow: null, unfinishedCount: 1 },
    });
    expect(result.map((item) => item.id)).toEqual(["urgente", "courte"]);
  });

  it("fait remonter le souhait du bilan et laisse respirer une tâche souvent reportée", () => {
    const result = selectCopilotActions([
      action("ranger la cuisine", 10, 4),
      action("préparer le dossier", 10, 4),
      action("répondre au courrier", 10, 4),
    ], {
      brainState: "go", skipped: new Set(), profile: EMPTY_COPILOT_PROFILE,
      previousReview: { mood: null, intensity: null, tomorrow: "Préparer le dossier", unfinishedCount: 0 },
      skipCounts: { "ranger la cuisine": 3 },
    });
    expect(result.map((item) => item.id)).toEqual(["préparer le dossier", "répondre au courrier", "ranger la cuisine"]);
  });
});
