/**
 * Espace « Moi » : une seule lecture des données déjà enregistrées, partagée par
 * Mon portrait, le Copilote et Mes petits moments. Aucun stockage parallèle,
 * aucune interprétation : on ne restitue que ce que la personne a noté.
 * Le contenu du journal ne sort jamais vers le Copilote.
 */
import { supabase } from "@/integrations/supabase/client";
import { emotions } from "@/data/emotions";
import { CHALLENGES } from "@/lib/onboarding";
import { DIFFICULTY_OPTIONS, GOAL_OPTIONS, PLACE_OPTIONS } from "@/lib/spaces";

const DAY = 86_400_000;

/* ─────────── Ressentis ─────────── */

const MOOD_LABELS: Record<string, string> = { calm: "Sereine", ok: "Ça va", tense: "Tendue", overflow: "Débordée" };

export const feelingLabel = (id: string) =>
  emotions.find((e) => e.id === id)?.label ?? MOOD_LABELS[id] ?? (id === "neutre" ? "Bof" : id === "enervee" ? "Énervée" : id);

/** Ressentis de fatigue ou de débordement : seuls ceux-là raccourcissent les suggestions. */
const HEAVY = new Set(["epuisee", "submergee", "surmenage", "survie", "overflow"]);

export type FeelingNote = { id: string; at: string };

/** Les saisies utilisent un instant pour les émotions et un jour UTC pour Calme en clair. */
export function feelingDayBounds(now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return {
    start: start.toISOString(), end: end.toISOString(),
    firstDate: start.toISOString().slice(0, 10),
    lastDate: new Date(end.getTime() - 1).toISOString().slice(0, 10),
  };
}

/** Présence seulement : aucune interprétation, ni fusion de ressentis contradictoires. */
export async function fetchFeelingNotedToday(uid: string, now = new Date()): Promise<boolean> {
  const day = feelingDayBounds(now);
  const [checkins, moods] = await Promise.all([
    supabase.from("emotion_checkins").select("id").eq("user_id", uid)
      .gte("created_at", day.start).lt("created_at", day.end).limit(1),
    supabase.from("mood_responses").select("id").eq("user_id", uid)
      .gte("updated_at", day.start).lt("updated_at", day.end)
      .gte("response_date", day.firstDate).lte("response_date", day.lastDate).limit(1),
  ]);
  if (checkins.error) throw checkins.error;
  if (moods.error) throw moods.error;
  return !!(checkins.data?.length || moods.data?.length);
}

/** Le dernier ressenti noté aujourd'hui (heure locale), s'il appelle à alléger. */
export function heavyFeelingToday(notes: FeelingNote[], now = new Date()): string | null {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const latest = notes
    .filter((n) => Date.parse(n.at) >= start.getTime())
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
  return latest && HEAVY.has(latest.id) ? feelingLabel(latest.id) : null;
}

/* ─────────── Objectifs ─────────── */

export type GoalRow = {
  id: string;
  title: string;
  kind: string;
  done: boolean;
  achieved_at: string | null;
  steps: unknown;
};

const readSteps = (value: unknown): { t: string; done: boolean }[] =>
  Array.isArray(value)
    ? value.flatMap((s) =>
        s && typeof s === "object" && typeof (s as { t?: unknown }).t === "string"
          ? [{ t: (s as { t: string }).t, done: (s as { done?: unknown }).done === true }]
          : [],
      )
    : [];

/** Pour chaque objectif en cours : la première étape qu'elle a elle-même écrite et pas encore cochée. */
export function nextGoalSteps(goals: Pick<GoalRow, "id" | "title" | "done" | "steps">[]) {
  return goals.flatMap((g) => {
    if (g.done) return [];
    const step = readSteps(g.steps).find((s) => !s.done && s.t.trim());
    return step ? [{ id: g.id, title: g.title, step: step.t.trim() }] : [];
  });
}

/* ─────────── Petits moments ─────────── */

export type MomentCounts = {
  journal: number;
  emotions: number;
  emotionDays: number;
  supports: number;
  children: number;
  appointments: number;
  goalsReached: number;
};

/** Les petits moments se déduisent des données du compte, pas de l'appareil. */
export function unlockedMoments(c: MomentCounts): string[] {
  const rules: [string, boolean][] = [
    ["first_journal", c.journal > 0],
    ["first_emotion", c.emotions > 0],
    ["week_emotions", c.emotionDays >= 7],
    ["first_routine", c.supports > 0],
    ["ten_routines", c.supports >= 10],
    ["first_child", c.children > 0],
    ["first_appointment", c.appointments > 0],
    ["first_goal", c.goalsReached > 0],
  ];
  return rules.filter(([, ok]) => ok).map(([key]) => key);
}

export async function fetchMomentCounts(uid: string): Promise<MomentCounts> {
  const count = (table: "private_journal_entries" | "autonomy_supports" | "family_medical_profiles" | "appointments") =>
    supabase.from(table).select("id", { count: "exact", head: true }).eq("user_id", uid);
  const [journal, supports, children, appointments, goals, checkins] = await Promise.all([
    count("private_journal_entries"),
    count("autonomy_supports"),
    count("family_medical_profiles"),
    count("appointments"),
    supabase.from("personal_goals").select("id", { count: "exact", head: true })
      .eq("user_id", uid).eq("kind", "objectif").eq("done", true),
    supabase.from("emotion_checkins").select("created_at", { count: "exact" })
      .eq("user_id", uid).order("created_at").limit(1000),
  ]);
  const failed = [journal, supports, children, appointments, goals, checkins].find((r) => r.error);
  if (failed) throw failed.error;
  return {
    journal: journal.count ?? 0,
    supports: supports.count ?? 0,
    children: children.count ?? 0,
    appointments: appointments.count ?? 0,
    goalsReached: goals.count ?? 0,
    emotions: checkins.count ?? 0,
    emotionDays: new Set((checkins.data ?? []).map((r) => new Date(r.created_at).toDateString())).size,
  };
}

/* ─────────── Mon portrait ─────────── */

export type PortraitData = {
  feelings: FeelingNote[];
  goals: GoalRow[];
  habits: { id: string; name: string }[];
  habitChecks: { habit_id: string; day: string }[];
  victories: { content: string; created_at: string }[];
  timeline: { before_text: string | null; today_text: string | null; updated_at: string } | null;
  parcoursDone: number;
  weekReviews: { week_number: number; answers: unknown; updated_at: string }[];
  profile: { challenges: string[] | null; organization_goal: string[] | null; preferred_needs: string[] | null; personalization_prefs: unknown } | null;
  energyDrains: string[];
};

export type FactGroup = { heading: string; lines: string[]; to?: string };
export type PortraitFacts = {
  resources: FactGroup[];
  evolutions: FactGroup[];
  needs: FactGroup[];
  milestones: { date: string; label: string }[];
  isEmpty: boolean;
};

const clip = (text: string, max = 160) => {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

const group = (heading: string, lines: string[], to?: string): FactGroup[] =>
  lines.length ? [{ heading, lines, to }] : [];

const answersOf = (reviews: PortraitData["weekReviews"], keys: string[]) =>
  reviews.flatMap((r) => {
    const a = r.answers && typeof r.answers === "object" ? (r.answers as Record<string, unknown>) : {};
    return keys.flatMap((k) => (typeof a[k] === "string" && (a[k] as string).trim() ? [clip(a[k] as string)] : []));
  });

const topFeelings = (notes: FeelingNote[]) => {
  const counts = new Map<string, number>();
  for (const n of notes) {
    const label = feelingLabel(n.id);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([label, n]) => `${label} · ${n} fois`);
};

const labelsFor = (ids: string[] | null | undefined, options: { id: string; label: string }[]) =>
  (ids ?? []).flatMap((id) => options.find((o) => o.id === id)?.label ?? []);

export function buildPortraitFacts(d: PortraitData, now = new Date()): PortraitFacts {
  const since = now.getTime() - 30 * DAY;
  const before = now.getTime() - 60 * DAY;
  const recent = d.feelings.filter((f) => Date.parse(f.at) >= since);
  const previous = d.feelings.filter((f) => Date.parse(f.at) >= before && Date.parse(f.at) < since);
  const sinceDay = new Date(since).toISOString().slice(0, 10);

  const habitLines = d.habits
    .map((h) => ({ name: h.name, days: d.habitChecks.filter((c) => c.habit_id === h.id && c.day >= sinceDay).length }))
    .filter((h) => h.days > 0)
    .sort((a, b) => b.days - a.days)
    .slice(0, 5)
    .map((h) => `${h.name} · ${h.days} jour${h.days > 1 ? "s" : ""}`);

  const stepLines = d.goals.flatMap((g) => {
    const steps = readSteps(g.steps);
    const done = steps.filter((s) => s.done).length;
    return !g.done && done > 0 ? [`${g.title} · ${done} étape${done > 1 ? "s" : ""} sur ${steps.length}`] : [];
  });

  const resources = [
    ...group("Tes réussites", d.goals.filter((g) => g.done).slice(0, 5).map((g) => g.title), "/moi/objectifs"),
    ...group("Tes petites victoires écrites", d.victories.slice(0, 3).map((v) => clip(v.content)), "/lies-autrement/journal"),
    ...group("Ce que tu as noté comme utile ou à garder", answersOf(d.weekReviews, ["utile", "garder"]).slice(0, 4), "/avancer"),
    ...group("Habitudes cochées ces 30 jours", habitLines, "/moi/habitudes"),
  ];

  const frise = [
    ...(d.timeline?.before_text?.trim() ? [`Avant : ${clip(d.timeline.before_text)}`] : []),
    ...(d.timeline?.today_text?.trim() ? [`Aujourd'hui : ${clip(d.timeline.today_text)}`] : []),
  ];
  const evolutions = [
    ...group("Ressentis les plus notés ces 30 jours", topFeelings(recent), "/moi/emotions"),
    ...group("Les 30 jours d'avant", recent.length ? topFeelings(previous) : [], "/moi/emotions"),
    ...group("Objectifs qui avancent", stepLines.slice(0, 5), "/moi/objectifs"),
    ...group("Dans ta frise, avec tes mots", frise, "/frise-evolution"),
    ...group(
      "Mon chemin vers moi",
      d.parcoursDone ? [`${d.parcoursDone} fiche${d.parcoursDone > 1 ? "s" : ""} terminée${d.parcoursDone > 1 ? "s" : ""}`] : [],
      "/avancer",
    ),
  ];

  const prefs = d.profile?.personalization_prefs && typeof d.profile.personalization_prefs === "object"
    ? (d.profile.personalization_prefs as { situations?: unknown; copilot?: { availableMinutes?: unknown; guidance?: unknown } })
    : {};
  const support = [
    ...(typeof prefs.copilot?.availableMinutes === "number" ? [`${prefs.copilot.availableMinutes} min disponibles`] : []),
    ...(prefs.copilot?.guidance === "contexte" ? ["Des suggestions avec le pourquoi"] : []),
    ...(prefs.copilot?.guidance === "essentiel" ? ["Juste l'action, sans explication"] : []),
  ];
  const needs = [
    ...group("Ce qui te pèse", [
      ...labelsFor(d.profile?.challenges, [...DIFFICULTY_OPTIONS, ...CHALLENGES]),
    ]),
    ...group("Ce que tu souhaites", [
      ...labelsFor(d.profile?.organization_goal, GOAL_OPTIONS),
      ...labelsFor(d.profile?.preferred_needs, PLACE_OPTIONS),
    ]),
    ...group(
      "Situations que tu as ajoutées",
      Array.isArray(prefs.situations) ? prefs.situations.filter((s): s is string => typeof s === "string").slice(-4).reverse().map((s) => clip(s)) : [],
    ),
    ...group(
      "Ce qui t'a demandé de l'énergie",
      [...answersOf(d.weekReviews, ["energie"]), ...d.energyDrains.map((e) => clip(e))].slice(0, 4),
    ),
    ...group("Ta façon d'être accompagnée", support, "/aujourdhui?copilote=1"),
  ];

  const milestones = [
    ...d.goals.filter((g) => g.done && g.achieved_at).map((g) => ({ date: g.achieved_at!, label: `Réussite : ${g.title}` })),
    ...d.weekReviews.map((r) => ({ date: r.updated_at, label: `Bilan de la semaine ${r.week_number}` })),
    ...(frise.length && d.timeline ? [{ date: d.timeline.updated_at, label: "Ta frise d'évolution" }] : []),
  ]
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 6);

  return {
    resources,
    evolutions,
    needs,
    milestones,
    isEmpty: !resources.length && !evolutions.length && !needs.length && !milestones.length,
  };
}

/** Lecture limitée au compte connecté (filtre explicite en plus des règles de la base). */
export async function fetchPortraitData(uid: string, now = new Date()): Promise<PortraitData> {
  const since60 = new Date(now.getTime() - 60 * DAY).toISOString();
  const day30 = new Date(now.getTime() - 30 * DAY).toISOString().slice(0, 10);
  const [checkins, moods, goals, habits, checks, journal, timeline, days, reviews, profile, planner] = await Promise.all([
    supabase.from("emotion_checkins").select("emotion, created_at").eq("user_id", uid).gte("created_at", since60).order("created_at", { ascending: false }).limit(1000),
    supabase.from("mood_responses").select("mood, updated_at").eq("user_id", uid).gte("updated_at", since60).limit(200),
    supabase.from("personal_goals").select("id, title, kind, done, achieved_at, steps").eq("user_id", uid).order("updated_at", { ascending: false }).limit(100),
    supabase.from("habits").select("id, name").eq("user_id", uid).eq("archived", false).limit(30),
    supabase.from("habit_checks").select("habit_id, day").eq("user_id", uid).gte("day", day30).order("day", { ascending: false }).limit(1000),
    supabase.from("private_journal_entries").select("content, created_at").eq("user_id", uid).eq("prompt_key", "victoire").order("created_at", { ascending: false }).limit(3),
    supabase.from("evolution_timelines").select("before_text, today_text, updated_at").eq("user_id", uid).maybeSingle(),
    supabase.from("parcours_day_entries").select("day_number").eq("user_id", uid).eq("status", "done").limit(56),
    supabase.from("parcours_week_reviews").select("week_number, answers, updated_at").eq("user_id", uid).order("updated_at", { ascending: false }).limit(8),
    supabase.from("profiles").select("challenges, organization_goal, preferred_needs, personalization_prefs").eq("user_id", uid).maybeSingle(),
    supabase.from("daily_planner").select("review_energy_drain").eq("user_id", uid).not("review_saved_at", "is", null).not("review_energy_drain", "is", null).order("day", { ascending: false }).limit(3),
  ]);
  // Une lecture en échec ne doit jamais passer pour « rien d'enregistré ».
  const failed = [checkins, moods, goals, habits, checks, journal, timeline, days, reviews, profile, planner].find((r) => r.error);
  if (failed) throw failed.error;
  return {
    feelings: [
      ...(checkins.data ?? []).map((c) => ({ id: c.emotion, at: c.created_at })),
      ...(moods.data ?? []).map((m) => ({ id: m.mood, at: m.updated_at })),
    ],
    goals: (goals.data ?? []) as GoalRow[],
    habits: habits.data ?? [],
    habitChecks: checks.data ?? [],
    victories: journal.data ?? [],
    timeline: timeline.data,
    parcoursDone: days.data?.length ?? 0,
    weekReviews: reviews.data ?? [],
    profile: profile.data,
    energyDrains: (planner.data ?? []).flatMap((p) => (p.review_energy_drain?.trim() ? [p.review_energy_drain] : [])),
  };
}
