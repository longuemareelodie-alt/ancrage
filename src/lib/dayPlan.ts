import { addDays, format, parseISO } from "date-fns";
import type { BrainState } from "@/hooks/usePulseState";
import { baseMinutes, bucketOf } from "@/lib/pulseDurations";

export type DayPlanTask = {
  id: string;
  title: string;
  done: boolean;
  due_date: string | null;
  priority: string | null;
};

export type PlannedTask = DayPlanTask & {
  minutes: number;
  urgent: boolean;
};

export type DayPlanOptions = {
  day: string;
  energy: BrainState | null;
  availableMinutes: number | null;
  lightDay: boolean;
  pendingPriorities: number;
  fixedCommitments: number;
};

export function isHighPriority(priority: string | null) {
  return priority === "haute" || priority === "high";
}

export function isUrgentTask(task: DayPlanTask, day: string) {
  if (task.done) return false;
  return Boolean(
    (task.due_date && task.due_date < day) ||
    (task.due_date === day && isHighPriority(task.priority)),
  );
}

export function nextDayKey(day: string) {
  return format(addDays(parseISO(day), 1), "yyyy-MM-dd");
}

function urgencyRank(task: DayPlanTask, day: string) {
  if (task.due_date && task.due_date < day) return 0;
  if (task.due_date === day && isHighPriority(task.priority)) return 1;
  if (task.due_date === day) return 2;
  return 3;
}

/**
 * Compose la partie flexible de la journée depuis les tâches existantes.
 * Les rendez-vous et priorités réduisent le nombre de tâches proposés ;
 * les tâches non retenues restent enregistrées, sans être déplacées.
 */
export function buildDayPlan(todos: DayPlanTask[], options: DayPlanOptions) {
  const candidates = todos
    .filter((task) => !task.done && (!task.due_date || task.due_date <= options.day))
    .map((task) => ({
      ...task,
      minutes: baseMinutes("tache", bucketOf(task.title)),
      urgent: isUrgentTask(task, options.day),
    }))
    .sort((a, b) =>
      urgencyRank(a, options.day) - urgencyRank(b, options.day) ||
      a.minutes - b.minutes ||
      a.title.localeCompare(b.title, "fr")
    );

  const energyCapacity = options.energy === "sature" || options.energy === "ko"
    ? 1
    : options.energy === "moyen"
      ? 2
      : 3;
  const occupiedSlots = Math.min(2, options.pendingPriorities) + Math.min(2, options.fixedCommitments);
  const capacity = options.lightDay ? 1 : Math.max(1, energyCapacity - occupiedSlots);

  const visible: PlannedTask[] = [];
  const later: PlannedTask[] = [];
  let plannedMinutes = 0;

  candidates.forEach((task) => {
    const fitsTime = options.availableMinutes === null || plannedMinutes + task.minutes <= options.availableMinutes;
    const keepOneUrgent = visible.length === 0 && task.urgent;
    if (visible.length < capacity && (fitsTime || keepOneUrgent)) {
      visible.push(task);
      plannedMinutes += task.minutes;
    } else {
      later.push(task);
    }
  });

  return {
    visible,
    later,
    capacity,
    plannedMinutes,
    urgentCount: candidates.filter((task) => task.urgent).length,
  };
}

/** Après un imprévu, seules les tâches souples du jour sont reportées. */
export function postponableAfterDisruption(todos: DayPlanTask[], day: string) {
  return todos.filter((task) =>
    !task.done &&
    (!task.due_date || task.due_date === day) &&
    !isUrgentTask(task, day)
  );
}
