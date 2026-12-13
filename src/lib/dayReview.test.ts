import { describe, expect, it } from "vitest";
import { isOverloadedReview, matchesReviewTomorrow, readPreviousDayReview, reviewMaximumMinutes } from "./dayReview";

const stored = {
  review_saved_at: "2026-12-12T20:00:00Z",
  mood: "Fatiguée",
  intensity: 4,
  review_tomorrow: "Préparer le dossier sans me presser",
  review_unfinished_count: 2,
};

describe("bilan transmis au copilote", () => {
  it("ignore une journée qui n’a pas de bilan enregistré", () => {
    expect(readPreviousDayReview({ ...stored, review_saved_at: null })).toBeNull();
    expect(reviewMaximumMinutes(null)).toBe(999);
  });

  it("reprend un bilan partiel sans compléter les informations absentes", () => {
    expect(readPreviousDayReview({ ...stored, intensity: null, review_tomorrow: null })).toEqual({
      mood: "Fatiguée", intensity: null, tomorrow: null, unfinishedCount: 2,
    });
  });

  it("reconnaît une charge élevée seulement à partir du ressenti et des tâches réels", () => {
    expect(isOverloadedReview(readPreviousDayReview(stored))).toBe(true);
    expect(isOverloadedReview(readPreviousDayReview({ ...stored, intensity: null, mood: "Ça va" }))).toBe(false);
  });

  it("allège le lendemain après une journée épuisante", () => {
    expect(reviewMaximumMinutes(readPreviousDayReview({ ...stored, mood: "Épuisée", review_unfinished_count: 1 }))).toBe(10);
  });

  it("rapproche une tâche existante du souhait noté pour demain", () => {
    const review = readPreviousDayReview(stored);
    expect(matchesReviewTomorrow({ label: "Préparer le dossier" }, review)).toBe(true);
    expect(matchesReviewTomorrow({ label: "Ranger la cuisine" }, review)).toBe(false);
  });
});
