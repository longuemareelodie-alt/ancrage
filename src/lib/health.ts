/**
 * Santé & bien-être : règles fixes sur ce qui est noté. Aucune IA, aucun
 * diagnostic, aucune interprétation : on affiche des faits et on les compte.
 */
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { toCalendarItems, shiftDay, type AgendaEvent, type CalendarItem, type HealthAppointment } from "@/lib/organisation";

export const SLEEP_LEVELS = [
  { id: "difficile", label: "Difficile" },
  { id: "moyen", label: "Moyen" },
  { id: "bon", label: "Bon" },
] as const;
export type SleepQuality = (typeof SLEEP_LEVELS)[number]["id"];
export type SleepEntry = { quality?: SleepQuality; hours?: number };
export type WellbeingPrefs = { sleep: Record<string, SleepEntry>; showHabits: boolean };

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

export const validHours = (hours: unknown): hours is number =>
  typeof hours === "number" && Number.isFinite(hours) && hours > 0 && hours <= 24;

/** Lu depuis `profiles.personalization_prefs.wellbeing`, visible du seul compte. */
export function readWellbeing(prefs: unknown): WellbeingPrefs {
  const raw = record(record(prefs).wellbeing);
  const sleep: Record<string, SleepEntry> = {};
  Object.entries(record(raw.sleep)).forEach(([day, value]) => {
    const entry = record(value);
    const quality = SLEEP_LEVELS.find((l) => l.id === entry.quality)?.id;
    const hours = validHours(entry.hours) ? entry.hours : undefined;
    if (quality || hours) sleep[day] = { ...(quality && { quality }), ...(hours && { hours }) };
  });
  return { sleep, showHabits: raw.showHabits === true };
}

/** Une entrée vide retire le jour : rien n'est gardé « par défaut ». */
export function withSleep(prefs: WellbeingPrefs, day: string, entry: SleepEntry): WellbeingPrefs {
  const sleep = { ...prefs.sleep };
  if (entry.quality || entry.hours) sleep[day] = entry;
  else delete sleep[day];
  return { ...prefs, sleep };
}

export type EnergyState = "go" | "moyen" | "sature" | "ko";

export type WellbeingDay = {
  day: string;
  sleep?: SleepEntry;
  energy?: EnergyState;
  feelings: string[];
  habits: string[];
};

export function buildWellbeingDays(input: {
  today: string;
  sleep: Record<string, SleepEntry>;
  energy: { day: string; state: string }[];
  feelings: { day: string; label: string }[];
  habits: { day: string; name: string }[];
  length?: number;
}): WellbeingDay[] {
  const days = Array.from({ length: input.length ?? 30 }, (_, i) => shiftDay(input.today, -i));
  return days.flatMap((day) => {
    const entry: WellbeingDay = {
      day,
      sleep: input.sleep[day],
      energy: input.energy.find((e) => e.day === day)?.state as EnergyState | undefined,
      feelings: [...new Set(input.feelings.filter((f) => f.day === day).map((f) => f.label))],
      habits: input.habits.filter((h) => h.day === day).map((h) => h.name),
    };
    // Une habitude seule ne crée pas de journée : elle accompagne ce qui est noté.
    return entry.sleep || entry.energy || entry.feelings.length ? [entry] : [];
  });
}

export type Trend = { key: "sleep" | "energy"; text: string };

/** Compte les 14 derniers jours, et les 14 précédents quand il y a assez à comparer. */
export function wellbeingTrends(days: WellbeingDay[], today: string): Trend[] {
  const from = shiftDay(today, -13);
  const before = shiftDay(today, -27);
  const recent = days.filter((d) => d.day >= from && d.day <= today);
  const previous = days.filter((d) => d.day >= before && d.day < from);
  const count = (list: WellbeingDay[], noted: (d: WellbeingDay) => boolean, good: (d: WellbeingDay) => boolean) => {
    const all = list.filter(noted);
    return { noted: all.length, good: all.filter(good).length };
  };
  const rows: { key: Trend["key"]; label: string; noted: (d: WellbeingDay) => boolean; good: (d: WellbeingDay) => boolean }[] = [
    { key: "sleep", label: "Sommeil noté « bon »", noted: (d) => !!d.sleep?.quality, good: (d) => d.sleep?.quality === "bon" },
    { key: "energy", label: "Énergie « GO » ou « Moyen »", noted: (d) => !!d.energy, good: (d) => d.energy === "go" || d.energy === "moyen" },
  ];
  return rows.flatMap(({ key, label, noted, good }) => {
    const now = count(recent, noted, good);
    if (!now.noted) return [];
    const then = count(previous, noted, good);
    const comparison = now.noted >= 3 && then.noted >= 3 ? ` Les 14 jours d'avant : ${then.good} sur ${then.noted}.` : "";
    return [{ key, text: `${label} : ${now.good} jour${now.good > 1 ? "s" : ""} sur ${now.noted} notés ces 14 derniers jours.${comparison}` }];
  });
}

export const difficultNights = (sleep: Record<string, SleepEntry>, today: string) =>
  Object.entries(sleep).filter(([day, s]) => day > shiftDay(today, -14) && day <= today && s.quality === "difficile").length;

/** Rendez-vous santé à venir : la fiche santé et l'agenda (catégorie santé), sans doublon. */
export function upcomingHealth(events: AgendaEvent[], appointments: HealthAppointment[], now = new Date()): CalendarItem[] {
  const today = format(now, "yyyy-MM-dd");
  const time = format(now, "HH:mm");
  return toCalendarItems(events.filter((e) => e.category === "santé"), appointments)
    .filter((i) => i.date > today || (i.date === today && (!i.time || i.time >= time)));
}

const normalize = (text: string) => text.trim().replace(/\s+/g, " ").toLocaleLowerCase("fr");

export type AppointmentKey = { id?: string; title: string; appointment_at: string; profile_id: string | null };

/** Même titre, même moment, même personne : c'est le même rendez-vous. */
export const isDuplicateAppointment = (list: AppointmentKey[], draft: AppointmentKey) =>
  list.some((a) => a.id !== draft.id
    && a.profile_id === draft.profile_id
    && new Date(a.appointment_at).getTime() === new Date(draft.appointment_at).getTime()
    && normalize(a.title) === normalize(draft.title));

export const findSameMedication = <T extends { name: string; profile_id: string | null; active: boolean }>(
  list: T[], name: string, profileId: string | null,
) => (name.trim() ? list.find((m) => m.active && m.profile_id === profileId && normalize(m.name) === normalize(name)) : undefined);

const longDay = (day: string) => format(parseISO(day), "d MMMM yyyy", { locale: fr });

/** Ne fait que dire les dates saisies : ne conclut rien sur le traitement. */
export function treatmentPeriod(start: string | null, end: string | null, today: string) {
  const ended = !!end && end < today;
  const text = start && end ? `Du ${longDay(start)} au ${longDay(end)}`
    : end ? `Jusqu'au ${longDay(end)}`
    : start ? `Depuis le ${longDay(start)}`
    : "Non renseignée";
  return { text: start && !end && start > today ? `À partir du ${longDay(start)}` : text, ended };
}

export type Question = { text: string; source: string };

export function appointmentQuestions(input: {
  treatments: string[];
  vaccines: { name: string; due: string }[];
  difficultNights: number;
}): Question[] {
  const out: Question[] = [];
  if (input.treatments.length) {
    out.push({ text: `Pouvez-vous faire le point avec moi sur : ${input.treatments.join(", ")} ?`, source: "D'après les traitements notés" });
  }
  input.vaccines.forEach((v) => out.push({ text: `Où en est le rappel ${v.name}, noté pour le ${longDay(v.due)} ?`, source: "D'après les vaccins notés" }));
  if (input.difficultNights >= 3) {
    out.push({ text: `J'ai noté un sommeil difficile ${input.difficultNights} fois ces 14 derniers jours. On peut en parler ?`, source: "D'après ton sommeil noté" });
  }
  out.push(
    { text: "Que faut-il surveiller d'ici le prochain rendez-vous ?", source: "Question courante" },
    { text: "Y a-t-il un suivi ou un examen à prévoir ?", source: "Question courante" },
  );
  return out;
}

export const QUESTIONS_TITLE = "Questions à poser :";

/** Ajoute la question dans les notes existantes du rendez-vous, une seule fois. */
export function appendQuestion(notes: string | null, question: string) {
  const current = (notes ?? "").trimEnd();
  if (current.includes(`- ${question}`)) return current;
  if (!current) return `${QUESTIONS_TITLE}\n- ${question}`;
  return current.includes(QUESTIONS_TITLE) ? `${current}\n- ${question}` : `${current}\n\n${QUESTIONS_TITLE}\n- ${question}`;
}
