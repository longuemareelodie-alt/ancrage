/**
 * Règles du calendrier et des tâches, sans IA et sans seconde source :
 * tout se lit depuis `agenda_events`, `appointments` et `todo_items`.
 */
import { addDays, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { dayLoad, isHighPriority, isUrgentTask } from "@/lib/dayPlan";
import type { BrainState } from "@/hooks/usePulseState";
import { baseMinutes, bucketOf } from "@/lib/pulseDurations";

export type AgendaEvent = {
  id: string; title: string; description: string | null; event_date: string; event_time: string | null;
  location: string | null; category: string; reminder_offset_hours: number; profile_id?: string | null;
};
export type HealthAppointment = { id: string; title: string; appointment_at: string; location: string | null; profile_id?: string | null };
export type Todo = {
  id: string; title: string; done: boolean; priority: string | null; due_date: string | null;
  reminder_offset_hours: number; domain: string | null; profile_id: string | null; updated_at: string;
};

export const REMINDER_OFFSETS = [
  { value: 0, label: "Le jour même" },
  { value: 24, label: "1 jour avant" },
  { value: 48, label: "2 jours avant" },
  { value: 72, label: "3 jours avant" },
];

export const EVENT_CATEGORIES = [
  { id: "perso", label: "Perso", dot: "bg-primary", bar: "border-l-primary" },
  { id: "famille", label: "Famille", dot: "bg-amber-400", bar: "border-l-amber-400" },
  { id: "santé", label: "Santé", dot: "bg-emerald-500", bar: "border-l-emerald-500" },
  { id: "travail", label: "Travail", dot: "bg-sky-600", bar: "border-l-sky-600" },
  { id: "autre", label: "Autre", dot: "bg-muted-foreground/60", bar: "border-l-muted-foreground/60" },
] as const;

export const categoryOf = (id: string | null | undefined) =>
  EVENT_CATEGORIES.find((c) => c.id === id) ?? EVENT_CATEGORIES[EVENT_CATEGORIES.length - 1];

export type CalendarItem = {
  key: string;
  id: string;
  kind: "agenda" | "rdv";
  date: string;
  time: string | null;
  title: string;
  location: string | null;
  category: string;
  profileId: string | null;
};

export const dayKey = (date: Date) => format(date, "yyyy-MM-dd");
export const shiftDay = (key: string, days: number) => dayKey(addDays(parseISO(key), days));

const normalize = (text: string) => text.trim().toLocaleLowerCase("fr");

const byMoment = (a: CalendarItem, b: CalendarItem) =>
  a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title, "fr");

/** Un rendez-vous santé aussi noté dans l'agenda (même jour, heure et titre) n'apparaît qu'une fois. */
export function toCalendarItems(events: AgendaEvent[], appointments: HealthAppointment[]): CalendarItem[] {
  const items: CalendarItem[] = events.map((e) => ({
    key: `agenda-${e.id}`, id: e.id, kind: "agenda", date: e.event_date, time: e.event_time?.slice(0, 5) ?? null,
    title: e.title, location: e.location, category: e.category, profileId: e.profile_id ?? null,
  }));
  const signature = (i: { date: string; time: string | null; title: string }) => `${i.date}|${i.time}|${normalize(i.title)}`;
  const seen = new Set(items.map(signature));
  appointments.forEach((a) => {
    const at = new Date(a.appointment_at);
    const item: CalendarItem = {
      key: `rdv-${a.id}`, id: a.id, kind: "rdv", date: dayKey(at), time: format(at, "HH:mm"),
      title: a.title, location: a.location || null, category: "santé", profileId: a.profile_id ?? null,
    };
    if (!seen.has(signature(item))) items.push(item);
  });
  return items.sort(byMoment);
}

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export type Conflict = { level: "same" | "close"; others: string[] };

/**
 * Les événements n'ont pas de durée enregistrée : on signale la même heure,
 * ou moins d'une heure d'écart, sans affirmer qu'ils se chevauchent.
 */
export function findConflicts(items: CalendarItem[]): Map<string, Conflict> {
  const result = new Map<string, Conflict>();
  const timed = items.filter((i) => i.time).sort(byMoment);
  const add = (key: string, level: Conflict["level"], other: string) => {
    const current = result.get(key) ?? { level: "close" as const, others: [] };
    result.set(key, { level: level === "same" ? "same" : current.level, others: [...current.others, other] });
  };
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length && timed[j].date === timed[i].date; j++) {
      const gap = minutesOf(timed[j].time!) - minutesOf(timed[i].time!);
      if (gap >= 60) break;
      const level = gap === 0 ? "same" : "close";
      add(timed[i].key, level, timed[j].title);
      add(timed[j].key, level, timed[i].title);
    }
  }
  return result;
}

export const conflictLabel = (c: Conflict) =>
  `${c.level === "same" ? "Même heure que" : "Moins d'1 h d'écart avec"} ${c.others.join(", ")}`;

export const openTasksOn = (todos: Todo[], date: string) => todos.filter((t) => !t.done && t.due_date === date);

/** Même repère de charge que « Ma journée » et « Aujourd'hui ». */
export const isBusyDay = (commitments: number, tasks: number) => dayLoad(null, tasks, 0, commitments).crowded;

export function weekDays(date: string): string[] {
  const start = startOfWeek(parseISO(date), { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => dayKey(addDays(start, i)));
}

export function monthDays(date: string): string[] {
  const from = startOfWeek(startOfMonth(parseISO(date)), { weekStartsOn: 1 });
  const to = endOfWeek(endOfMonth(parseISO(date)), { weekStartsOn: 1 });
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(dayKey(d));
  return out;
}

export type TaskGroup = { id: "urgent" | "today" | "important" | "normal" | "later"; label: string; tasks: Todo[] };

/** « Urgent » garde le même sens que dans le reste de l'appli : en retard, ou important et prévu aujourd'hui. */
export function groupOpenTasks(todos: Todo[], today: string): TaskGroup[] {
  const groups: TaskGroup[] = [
    { id: "urgent", label: "Urgent", tasks: [] },
    { id: "today", label: "Pour aujourd'hui", tasks: [] },
    { id: "important", label: "Important, à planifier", tasks: [] },
    { id: "normal", label: "Ensuite", tasks: [] },
    { id: "later", label: "Peut attendre", tasks: [] },
  ];
  todos.filter((t) => !t.done)
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.title.localeCompare(b.title, "fr"))
    .forEach((t) => {
      const index = isUrgentTask(t, today) ? 0
        : t.due_date === today ? 1
        : isHighPriority(t.priority) ? 2
        : t.priority === "basse" || t.priority === "low" ? 4 : 3;
      groups[index].tasks.push(t);
    });
  return groups.filter((g) => g.tasks.length > 0);
}

export type PlanDay = { commitments: number; priorities: number; lightDay: boolean };
export type Move = { task: Todo; to: string; reason: "retard" | "charge" | "sans-date" };

/**
 * Propose (sans rien écrire) une date pour les tâches en retard, en trop sur une
 * journée ou sans date. Les tâches importantes déjà datées à venir ne bougent pas.
 */
export function suggestSpread(todos: Todo[], options: {
  today: string;
  days: Record<string, PlanDay>;
  availableMinutes: number | null;
  energy: BrainState | null;
}): { moves: Move[]; unplaced: number } {
  const { today, days, availableMinutes, energy } = options;
  const window = Array.from({ length: 7 }, (_, i) => shiftDay(today, i));
  const open = todos.filter((t) => !t.done);
  const minutes = (t: Todo) => baseMinutes("tache", bucketOf(t.title));
  const rank = (t: Todo) => (isHighPriority(t.priority) ? 0 : t.priority === "basse" || t.priority === "low" ? 2 : 1);

  const slots = window.map((date) => {
    const info = days[date] ?? { commitments: 0, priorities: 0, lightDay: false };
    const capacity = info.lightDay
      ? 1
      : dayLoad(date === today ? energy : null, 0, info.priorities, info.commitments).capacity;
    return { date, capacity, count: 0, minutes: 0 };
  });

  const fitsIn = (slot: (typeof slots)[number], task: Todo) =>
    slot.count < slot.capacity && (availableMinutes === null || slot.minutes + minutes(task) <= availableMinutes);
  const take = (slot: (typeof slots)[number], task: Todo) => { slot.count += 1; slot.minutes += minutes(task); };

  // Un retard important revient aujourd'hui, avant tout le reste.
  const overdue = open.filter((t) => t.due_date && t.due_date < today)
    .sort((a, b) => rank(a) - rank(b) || a.due_date!.localeCompare(b.due_date!));
  const moves: Move[] = [];
  overdue.filter((t) => rank(t) === 0).forEach((task) => {
    take(slots[0], task);
    moves.push({ task, to: today, reason: "retard" });
  });

  const excess: Todo[] = [];
  slots.forEach((slot) => {
    open.filter((t) => t.due_date === slot.date)
      .sort((a, b) => rank(a) - rank(b) || minutes(a) - minutes(b))
      .forEach((task) => {
        if (fitsIn(slot, task) || rank(task) === 0) {
          take(slot, task);
        } else {
          excess.push(task);
        }
      });
  });

  const candidates: { task: Todo; reason: Move["reason"] }[] = [
    ...overdue.filter((t) => rank(t) !== 0).map((task) => ({ task, reason: "retard" as const })),
    ...excess.map((task) => ({ task, reason: "charge" as const })),
    ...open.filter((t) => !t.due_date).sort((a, b) => rank(a) - rank(b)).map((task) => ({ task, reason: "sans-date" as const })),
  ];

  let unplaced = 0;
  candidates.forEach(({ task, reason }) => {
    const slot = slots.find((s) => s.date !== task.due_date && fitsIn(s, task));
    if (!slot) { unplaced += 1; return; }
    take(slot, task);
    moves.push({ task, to: slot.date, reason });
  });
  return { moves, unplaced };
}

/** Une nouvelle échéance réarme le rappel, sinon il ne repartirait jamais. */
export const rescheduleFields = (dueDate: string | null) => ({ due_date: dueDate, reminder_sent_at: null });

export type EventDraft = {
  title: string; event_date: string; event_time: string; location: string; category: string;
  description: string; reminder_offset_hours: number;
};

/** Champs modifiables d'un événement ; le rappel n'est réarmé que si son moment change. */
export function eventFields(draft: EventDraft, previous?: AgendaEvent) {
  const fields = {
    title: draft.title.trim(),
    event_date: draft.event_date,
    event_time: draft.event_time || null,
    location: draft.location.trim() || null,
    category: draft.category,
    description: draft.description.trim() || null,
    reminder_offset_hours: draft.reminder_offset_hours,
  };
  const moved = previous && (
    previous.event_date !== fields.event_date
    || (previous.event_time?.slice(0, 5) ?? null) !== (fields.event_time?.slice(0, 5) ?? null)
    || previous.reminder_offset_hours !== fields.reminder_offset_hours
  );
  return moved ? { ...fields, reminder_sent_at: null } : fields;
}
