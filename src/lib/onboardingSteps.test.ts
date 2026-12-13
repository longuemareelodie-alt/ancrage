import { describe, expect, it } from "vitest";
import { missingProfileSteps, nextStep, onboardingPath } from "./onboardingSteps";

describe("accueil progressif", () => {
  it("ne redemande jamais une information déjà renseignée", () => {
    const path = onboardingPath({ preferred_needs: ["x"], caregiver_role: "mere", childCount: 1 }, "full");
    expect(path).toEqual([0, 2, 3, 4, 6, 8]);
  });
  it("profil vide : toutes les questions, puis le choix de la première action", () => {
    expect(onboardingPath(null, "full")).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it("compléter plus tard : seulement le manquant, sans enfant ni bienvenue", () => {
    expect(onboardingPath({ challenges: ["a"], address_style: "prenom" }, "complete")).toEqual([1, 3, 5, 8]);
    expect(missingProfileSteps({ challenges: ["a"], address_style: "prenom" })).toEqual([1, 3, 5]);
  });
  it("profil complet : rien à compléter", () => {
    expect(missingProfileSteps({ preferred_needs: ["a"], challenges: ["b"], organization_goal: ["c"], caregiver_role: "r", address_style: "s" })).toEqual([]);
  });
  it("avance à l'étape suivante du parcours, puis s'arrête", () => {
    expect(nextStep([0, 2, 4, 8], 2)).toBe(4);
    expect(nextStep([0, 2, 4, 8], 8)).toBeNull();
  });
});
