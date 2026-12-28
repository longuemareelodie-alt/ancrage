import { describe, expect, it } from "vitest";
import { buildDayPlan, dayLoad, selectTodayPriorities, nextDayKey, postponableAfterDisruption, type DayPlanTask } from "@/lib/dayPlan";

const task = (id: string, due_date: string | null, priority: string | null = "normal", done = false): DayPlanTask => ({
  id,
  title: `Tâche ${id}`,
  due_date,
  priority,
  done,
});

const options = {
  day: "2026-12-13",
  energy: "go" as const,
  availableMinutes: null,
  lightDay: false,
  pendingPriorities: 0,
  fixedCommitments: 0,
};

describe("organisation de la journée existante", () => {
  it("signale une charge potentielle selon les engagements et l’énergie déclarée", () => {
    expect(dayLoad("go", 0, 0, 3).crowded).toBe(true);
    expect(dayLoad("ko", 2, 0, 0).crowded).toBe(true);
    expect(dayLoad("go", 2, 0, 0).crowded).toBe(false);
    expect(dayLoad(null, 0, 0, 0).crowded).toBe(false);
  });

  it("garde trois repères importants sans doubler une tâche déjà écrite en priorité", () => {
    const items = [
      { label: "Ordinaire" }, { label: "Appeler", priority: true },
      { label: " appeler ", priority: true }, { label: "Échéance", urgent: true },
      { label: "Rendez-vous", time: "09:00" },
    ];
    expect(selectTodayPriorities(items).map((item) => item.label)).toEqual(["Échéance", "Appeler", "Rendez-vous"]);
    expect(items).toHaveLength(5);
  });

  it("ne confond pas deux rendez-vous de même nom", () => {
    expect(selectTodayPriorities([
      { id: "a1", kind: "rdv", label: "Consultation", time: "09:00" },
      { id: "a2", kind: "rdv", label: "Consultation", time: "14:00" },
    ])).toHaveLength(2);
  });
  it("fait passer les échéances dépassées et les tâches importantes en premier", () => {
    const plan = buildDayPlan([
      task("libre", null),
      task("importante", "2026-12-13", "haute"),
      task("retard", "2026-12-12"),
      task("jour", "2026-12-13"),
    ], options);

    expect(plan.visible.map((item) => item.id)).toEqual(["retard", "importante", "jour"]);
    expect(plan.urgentCount).toBe(2);
    expect(plan.later.map((item) => item.id)).toEqual(["libre"]);
  });

  it("respecte le temps disponible sans supprimer les tâches restantes", () => {
    const short = { ...task("courte", "2026-12-13"), title: "Court" };
    const long = { ...task("longue", "2026-12-13"), title: "Une tâche avec un intitulé vraiment très long à traiter" };
    const plan = buildDayPlan([long, short], { ...options, availableMinutes: 5 });

    expect(plan.visible.map((item) => item.id)).toEqual(["courte"]);
    expect(plan.plannedMinutes).toBe(5);
    expect(plan.later.map((item) => item.id)).toEqual(["longue"]);
  });

  it("réduit la charge selon l’énergie, les priorités et les rendez-vous", () => {
    const todos = ["a", "b", "c", "d"].map((id) => task(id, "2026-12-13"));
    expect(buildDayPlan(todos, { ...options, energy: "sature" }).visible).toHaveLength(1);
    expect(buildDayPlan(todos, { ...options, pendingPriorities: 1, fixedCommitments: 1 }).visible).toHaveLength(1);
    expect(buildDayPlan(todos, { ...options, lightDay: true }).visible).toHaveLength(1);
  });

  it("ne reporte après un imprévu que les tâches souples du jour", () => {
    const postponable = postponableAfterDisruption([
      task("sans-date", null),
      task("jour", "2026-12-13"),
      task("importante", "2026-12-13", "haute"),
      task("retard", "2026-12-12"),
      task("future", "2026-12-14"),
      task("faite", "2026-12-13", "normal", true),
    ], "2026-12-13");

    expect(postponable.map((item) => item.id)).toEqual(["sans-date", "jour"]);
  });

  it("calcule le lendemain sans changer de mois au mauvais moment", () => {
    expect(nextDayKey("2026-12-31")).toBe("2027-01-01");
  });
});
