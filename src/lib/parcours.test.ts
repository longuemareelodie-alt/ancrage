import { describe, expect, it } from "vitest";
import { canMarkDone, cleanAnswers, parseDayParam, resumeDay, statusAfterEdit } from "./parcours";
import { readFileSync } from "node:fs";
import { joursDeLaSemaine } from "./parcoursContent";
import type { ParcoursJour } from "@/data/parcoursJours";

// Les fiches vivent dans la base : on contrôle ce que la mise en base y a écrit.
const sql = readFileSync("drizzle/migrations/0013_security_community_accounts_course.sql", "utf8");
const PARCOURS_JOURS: ParcoursJour[] = JSON.parse(sql.split("('jours', $p$")[1].split("$p$")[0]);

describe("Parcours « Mon chemin vers moi »", () => {
  it("contient 56 fiches, 7 par semaine sur 8 semaines", () => {
    expect(PARCOURS_JOURS).toHaveLength(56);
    for (let s = 1; s <= 8; s++) expect(joursDeLaSemaine(PARCOURS_JOURS, s)).toHaveLength(7);
    expect(PARCOURS_JOURS[0].titre).toBe("Où est-ce que j'en suis aujourd'hui ?");
    expect(PARCOURS_JOURS[55].titre).toBe("La lettre à moi-même");
  });
  it("une fiche peut être marquée terminée sans aucune réponse", () => {
    expect(canMarkDone({})).toBe(true);
  });
  it("reprend à la dernière fiche consultée, pas au jour suivant", () => {
    expect(resumeDay([
      { day_number: 12, last_opened_at: "2026-12-10T10:00:00Z" },
      { day_number: 3, last_opened_at: "2026-12-14T10:00:00Z" },
      { day_number: 20, last_opened_at: null },
    ])).toBe(3);
    expect(resumeDay([])).toBeNull();
  });
  it("écrire reprend une fiche en pause et ne rouvre pas une fiche terminée", () => {
    expect(statusAfterEdit("not_started")).toBe("in_progress");
    expect(statusAfterEdit("paused")).toBe("in_progress");
    expect(statusAfterEdit("done")).toBe("done");
  });
  it("n'enregistre que les champs connus et non vides", () => {
    expect(cleanAnswers({ a: "oui", b: "  ", c: 4, z: "x" }, ["a", "b", "c"])).toEqual({ a: "oui" });
  });
  it("refuse un numéro de jour hors du parcours", () => {
    expect(parseDayParam("57")).toBeNull();
    expect(parseDayParam("0")).toBeNull();
    expect(parseDayParam("abc")).toBeNull();
    expect(parseDayParam("56")).toBe(56);
  });
});
