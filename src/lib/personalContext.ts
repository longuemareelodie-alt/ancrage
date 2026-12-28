/**
 * Espace « Moi » : une seule lecture des données déjà enregistrées, partagée par
 * Mon portrait, le Copilote et Mes petits moments. Aucun stockage parallèle,
 * aucune interprétation : on ne restitue que ce que la personne a noté.
 * Le contenu du journal ne sort jamais vers le Copilote.
 */
import { supabase } from "@/integrations/supabase/client";
import { emotions } from "@/data/emotions";
import { GENTLE_BADGES } from "@/lib/gentleBadges";
import { CHALLENGES } from "@/lib/onboarding";
import { readDayPriorities } from "@/lib/copilotProfile";
import {
  DIFFICULTY_OPTIONS, GOAL_MAP, GOAL_OPTIONS, LEGACY_SPACES, PLACE_MAP, PLACE_OPTIONS, type SpaceId,
} from "@/lib/spaces";
import { format } from "date-fns";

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

/** Les dix clés des petits moments. Les autres badges du compte n'en font pas partie. */
export const MOMENT_KEYS = GENTLE_BADGES.map((b) => b.key);

/** Fuseau réellement déclaré par l'appareil ; `null` plutôt qu'une valeur inventée. */
export function deviceTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** La session doit être celle du compte demandé : sinon une liste vide passerait pour « aucun moment ». */
async function assertSignedInAs(uid: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (data.session?.user.id !== uid) throw new Error("Le compte connecté a changé");
}

export type Moments = { keys: string[]; earned: Record<string, string>; syncPending: boolean };

/**
 * Seul l'historique enregistré par le serveur est affiché : aucun recalcul sur l'appareil.
 * La synchronisation le complète ; son échec ne le masque jamais.
 */
export async function fetchMoments(uid: string): Promise<Moments> {
  await assertSignedInAs(uid);
  const timeZone = deviceTimeZone();
  const syncPending = !timeZone || !!(await supabase.rpc("sync_gentle_moments", { _timezone: timeZone })).error;
  const { data, error } = await supabase.from("user_badges").select("badge_key, earned_at")
    .eq("user_id", uid).in("badge_key", MOMENT_KEYS);
  if (error) throw error;
  await assertSignedInAs(uid);
  return {
    keys: (data ?? []).map((row) => row.badge_key),
    earned: Object.fromEntries((data ?? []).map((row) => [row.badge_key, row.earned_at])),
    syncPending,
  };
}

/* ─────────── Mon portrait ─────────── */

export type PortraitData = {
  feelings: FeelingNote[];
  goals: GoalRow[];
  habits: { id: string; name: string }[];
  habitChecks: { habit_id: string; day: string }[];
  timeline: { before_text: string | null; today_text: string | null; updated_at: string } | null;
  parcoursDone: number;
  weekReviews: { week_number: number; answers: unknown; updated_at: string }[];
  profile: { challenges: string[] | null; organization_goal: string[] | null; preferred_needs: string[] | null; personalization_prefs: unknown } | null;
  energyDrains: string[];
  todayPriorities: string[];
  /** Espaces affichés sur le compte : les autres ne sont ni lus ni utilisés. */
  activeSpaces: SpaceId[];
};

/** « declare » : indiqué par la personne. « releve » : compté à partir de ses notes. */
export type Origin = "declare" | "releve";
export type PortraitItem = { key: string; text: string };
export type FactGroup = { heading: string; origin: Origin; items: PortraitItem[]; to?: string };
export const PORTRAIT_SECTIONS = ["resources", "functioning", "evolutions", "needs"] as const;
export type SectionId = (typeof PORTRAIT_SECTIONS)[number];
export type PortraitFacts = Record<SectionId, FactGroup[]> & { isEmpty: boolean };

const clip = (text: string, max = 160) => {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

const group = (heading: string, origin: Origin, items: PortraitItem[], to?: string): FactGroup[] =>
  items.length ? [{ heading, origin, items, to }] : [];

const answersOf = (reviews: PortraitData["weekReviews"], keys: string[]) =>
  reviews.flatMap((r) => {
    const a = r.answers && typeof r.answers === "object" ? (r.answers as Record<string, unknown>) : {};
    return keys.flatMap((k) =>
      typeof a[k] === "string" && (a[k] as string).trim()
        ? [{ key: `review:${r.week_number}:${k}`, text: clip(a[k] as string) }]
        : [],
    );
  });

/** Texte libre : la clé suit le texte, pour qu'un nouveau texte ne reste jamais masqué. */
const written = (prefix: string, texts: string[]): PortraitItem[] =>
  [...new Set(texts.map((t) => clip(t)).filter(Boolean))].map((text) => ({ key: `${prefix}:${text}`, text }));

const topFeelings = (notes: FeelingNote[], prefix: string): PortraitItem[] => {
  const counts = new Map<string, number>();
  for (const n of notes) counts.set(n.id, (counts.get(n.id) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, n]) => ({ key: `${prefix}:${id}`, text: `${feelingLabel(id)} · ${n} fois` }));
};

const choices = (prefix: string, ids: string[] | null | undefined, options: { id: string; label: string }[]) =>
  (ids ?? []).flatMap((id) => {
    const label = options.find((o) => o.id === id)?.label;
    return label ? [{ key: `${prefix}:${id}`, text: label }] : [];
  });

const shortDate = (date: string) =>
  new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

export function buildPortraitFacts(d: PortraitData, now = new Date()): PortraitFacts {
  const since = now.getTime() - 30 * DAY;
  const before = now.getTime() - 60 * DAY;
  const sinceDay = new Date(since).toISOString().slice(0, 10);
  const shows = (space: SpaceId | null | undefined) => !space || d.activeSpaces.includes(space);

  // Espace masqué : rien de ce qu'il contient n'entre dans le portrait.
  const moi = shows("moi");
  const feelings = moi ? d.feelings : [];
  const goals = moi ? d.goals : [];
  const reviews = moi ? d.weekReviews : [];
  const timeline = moi ? d.timeline : null;
  const organisation = shows("organisation");

  const recent = feelings.filter((f) => Date.parse(f.at) >= since);
  const previous = feelings.filter((f) => Date.parse(f.at) >= before && Date.parse(f.at) < since);

  const habitItems = (moi ? d.habits : [])
    .map((h) => ({ ...h, days: d.habitChecks.filter((c) => c.habit_id === h.id && c.day >= sinceDay).length }))
    .filter((h) => h.days > 0)
    .sort((a, b) => b.days - a.days)
    .slice(0, 5)
    .map((h) => ({ key: `habit:${h.id}`, text: `${h.name} · ${h.days} jour${h.days > 1 ? "s" : ""}` }));

  const stepItems = goals.flatMap((g) => {
    const steps = readSteps(g.steps);
    const done = steps.filter((s) => s.done).length;
    return !g.done && done > 0
      ? [{ key: `step:${g.id}`, text: `${g.title} · ${done} étape${done > 1 ? "s" : ""} sur ${steps.length}` }]
      : [];
  });

  const resources = [
    ...group("Tes réussites", "declare", goals.filter((g) => g.done).slice(0, 5).map((g) => ({ key: `goal:${g.id}`, text: g.title })), "/moi/objectifs"),
    ...group("Ce que tu as noté comme utile ou à garder", "declare", answersOf(reviews, ["utile", "garder"]).slice(0, 4), "/avancer"),
    ...group("Habitudes cochées ces 30 jours", "releve", habitItems, "/moi/habitudes"),
  ];

  const prefs = d.profile?.personalization_prefs && typeof d.profile.personalization_prefs === "object"
    ? (d.profile.personalization_prefs as { situations?: unknown; copilot?: { availableMinutes?: unknown; guidance?: unknown } })
    : {};
  const rhythm: PortraitItem[] = [
    ...(typeof prefs.copilot?.availableMinutes === "number" ? [{ key: "pref:minutes", text: `${prefs.copilot.availableMinutes} min disponibles` }] : []),
    ...(prefs.copilot?.guidance === "contexte" ? [{ key: "pref:guidance", text: "Des suggestions avec le pourquoi" }] : []),
    ...(prefs.copilot?.guidance === "essentiel" ? [{ key: "pref:guidance", text: "Juste l'action, sans explication" }] : []),
  ];
  const functioning = [
    ...group("Ce que tu souhaites organiser", "declare", choices("wish", d.profile?.organization_goal?.filter((id) => shows(GOAL_MAP[id])), GOAL_OPTIONS)),
    ...group("Ce qui compte pour toi", "declare", choices("place", d.profile?.preferred_needs?.filter((id) => shows(PLACE_MAP[id])), PLACE_OPTIONS)),
    ...group("Ton rythme et l'accompagnement", "declare", rhythm, "/aujourdhui?copilote=1"),
  ];

  const frise: PortraitItem[] = [
    ...(timeline?.before_text?.trim() ? [{ key: "frise:avant", text: `Avant : ${clip(timeline.before_text)}` }] : []),
    ...(timeline?.today_text?.trim() ? [{ key: "frise:aujourdhui", text: `Aujourd'hui : ${clip(timeline.today_text)}` }] : []),
  ];
  const milestones = [
    ...goals.filter((g) => g.done && g.achieved_at).map((g) => ({ key: `milestone:goal:${g.id}`, date: g.achieved_at!, label: `Réussite : ${g.title}` })),
    ...reviews.map((r) => ({ key: `milestone:week:${r.week_number}`, date: r.updated_at, label: `Bilan de la semaine ${r.week_number}` })),
    ...(frise.length && timeline ? [{ key: "milestone:frise", date: timeline.updated_at, label: "Ta frise d'évolution" }] : []),
  ]
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 6)
    .map((m) => ({ key: m.key, text: `${m.label} · ${shortDate(m.date)}` }));
  const parcoursDone = moi ? d.parcoursDone : 0;

  const evolutions = [
    ...group("Ressentis les plus notés ces 30 jours", "releve", topFeelings(recent, "feeling"), "/moi/emotions"),
    ...group("Les 30 jours d'avant", "releve", recent.length ? topFeelings(previous, "feeling-before") : [], "/moi/emotions"),
    ...group("Objectifs qui avancent", "releve", stepItems.slice(0, 5), "/moi/objectifs"),
    ...group("Dans ta frise, avec tes mots", "declare", frise, "/frise-evolution"),
    ...group(
      "Mon chemin vers moi",
      "releve",
      parcoursDone ? [{ key: "parcours:done", text: `${parcoursDone} fiche${parcoursDone > 1 ? "s" : ""} terminée${parcoursDone > 1 ? "s" : ""}` }] : [],
      "/avancer",
    ),
    ...group("Tes étapes datées", "releve", milestones),
  ];

  const needs = [
    ...group("Tes priorités du jour", "declare", organisation ? written("today", d.todayPriorities).slice(0, 3) : [], "/aujourdhui"),
    ...group("Tes objectifs en cours", "declare", goals.filter((g) => !g.done).slice(0, 4).map((g) => ({ key: `open:${g.id}`, text: g.title })), "/moi/objectifs"),
    ...group("Ce qui te pèse", "declare", choices("challenge", d.profile?.challenges, [...DIFFICULTY_OPTIONS, ...CHALLENGES])),
    ...group(
      "Situations que tu as ajoutées",
      "declare",
      written("situation", Array.isArray(prefs.situations) ? prefs.situations.filter((s): s is string => typeof s === "string").slice(-4).reverse() : []),
    ),
    ...group(
      "Ce qui t'a demandé de l'énergie",
      "declare",
      [...answersOf(reviews, ["energie"]), ...written("energy", organisation ? d.energyDrains : [])].slice(0, 4),
    ),
  ];

  return {
    resources,
    functioning,
    evolutions,
    needs,
    isEmpty: !resources.length && !functioning.length && !evolutions.length && !needs.length,
  };
}

/**
 * Lecture limitée au compte connecté (filtre explicite en plus des règles de la base).
 * Le journal privé n'est jamais lu, et les tables d'un espace masqué non plus.
 */
export async function fetchPortraitData(uid: string, now = new Date()): Promise<PortraitData> {
  const profile = await supabase.from("profiles")
    .select("challenges, organization_goal, preferred_needs, personalization_prefs, active_spaces, personalization_version")
    .eq("user_id", uid).maybeSingle();
  if (profile.error) throw profile.error;
  const activeSpaces = (profile.data?.personalization_version ?? 0) > 0
    ? ((profile.data?.active_spaces ?? []) as SpaceId[])
    : LEGACY_SPACES;
  const moi = activeSpaces.includes("moi");
  const organisation = activeSpaces.includes("organisation");
  const skipped = Promise.resolve({ data: null, error: null });

  const since60 = new Date(now.getTime() - 60 * DAY).toISOString();
  const day30 = new Date(now.getTime() - 30 * DAY).toISOString().slice(0, 10);
  const [checkins, moods, goals, habits, checks, timeline, days, reviews, planner, today] = await Promise.all([
    moi ? supabase.from("emotion_checkins").select("emotion, created_at").eq("user_id", uid).gte("created_at", since60).order("created_at", { ascending: false }).limit(1000) : skipped,
    moi ? supabase.from("mood_responses").select("mood, updated_at").eq("user_id", uid).gte("updated_at", since60).limit(200) : skipped,
    moi ? supabase.from("personal_goals").select("id, title, kind, done, achieved_at, steps").eq("user_id", uid).order("updated_at", { ascending: false }).limit(100) : skipped,
    moi ? supabase.from("habits").select("id, name").eq("user_id", uid).eq("archived", false).limit(30) : skipped,
    moi ? supabase.from("habit_checks").select("habit_id, day").eq("user_id", uid).gte("day", day30).order("day", { ascending: false }).limit(1000) : skipped,
    moi ? supabase.from("evolution_timelines").select("before_text, today_text, updated_at").eq("user_id", uid).maybeSingle() : skipped,
    moi ? supabase.from("parcours_day_entries").select("day_number").eq("user_id", uid).eq("status", "done").limit(56) : skipped,
    moi ? supabase.from("parcours_week_reviews").select("week_number, answers, updated_at").eq("user_id", uid).order("updated_at", { ascending: false }).limit(8) : skipped,
    organisation ? supabase.from("daily_planner").select("review_energy_drain").eq("user_id", uid).not("review_saved_at", "is", null).not("review_energy_drain", "is", null).order("day", { ascending: false }).limit(3) : skipped,
    organisation ? supabase.from("daily_planner").select("priorities").eq("user_id", uid).eq("day", format(now, "yyyy-MM-dd")).maybeSingle() : skipped,
  ]);
  // Une lecture en échec ne doit jamais passer pour « rien d'enregistré ».
  const failed = [checkins, moods, goals, habits, checks, timeline, days, reviews, planner, today].find((r) => r.error);
  if (failed) throw failed.error;
  return {
    feelings: [
      ...(checkins.data ?? []).map((c) => ({ id: c.emotion, at: c.created_at })),
      ...(moods.data ?? []).map((m) => ({ id: m.mood, at: m.updated_at })),
    ],
    goals: (goals.data ?? []) as GoalRow[],
    habits: habits.data ?? [],
    habitChecks: checks.data ?? [],
    timeline: timeline.data,
    parcoursDone: days.data?.length ?? 0,
    weekReviews: reviews.data ?? [],
    profile: profile.data,
    energyDrains: (planner.data ?? []).flatMap((p) => (p.review_energy_drain?.trim() ? [p.review_energy_drain] : [])),
    todayPriorities: readDayPriorities(today.data?.priorities).map((p) => p.text),
    activeSpaces,
  };
}

/* ─────────── Mon chemin et la frise ─────────── */

const dayOf = (at: string) => format(new Date(at), "yyyy-MM-dd");
const PAGE = 1000;

/** La base limite chaque réponse : un historique long se lit page par page. */
async function allRows<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await read(out.length, out.length + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return out;
  }
}

export type PathData = {
  feelings: FeelingNote[];
  achieved: { id: string; title: string; achieved_at: string }[];
  habits: { id: string; name: string }[];
  habitChecks: { habit_id: string; day: string }[];
  parcoursDone: { updated_at: string }[];
  weekReviews: { week_number: number; updated_at: string }[];
};

/** Les douze derniers mois, lus dans les espaces d'origine. Aucune copie, aucun contenu de journal. */
export async function fetchPathData(uid: string, now = new Date()): Promise<PathData> {
  const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const since = start.toISOString();
  const sinceDay = format(start, "yyyy-MM-dd");
  const [checkins, moods, achieved, habits, habitChecks, days, reviews] = await Promise.all([
    allRows((a, b) => supabase.from("emotion_checkins").select("emotion, created_at").eq("user_id", uid).gte("created_at", since).order("created_at").order("id").range(a, b)),
    allRows((a, b) => supabase.from("mood_responses").select("mood, updated_at").eq("user_id", uid).gte("updated_at", since).order("updated_at").order("id").range(a, b)),
    allRows((a, b) => supabase.from("personal_goals").select("id, title, achieved_at").eq("user_id", uid).eq("done", true).gte("achieved_at", since).order("achieved_at").order("id").range(a, b)),
    allRows((a, b) => supabase.from("habits").select("id, name").eq("user_id", uid).order("id").range(a, b)),
    allRows((a, b) => supabase.from("habit_checks").select("habit_id, day").eq("user_id", uid).gte("day", sinceDay).order("day").order("id").range(a, b)),
    allRows((a, b) => supabase.from("parcours_day_entries").select("updated_at").eq("user_id", uid).eq("status", "done").gte("updated_at", since).order("updated_at").order("id").range(a, b)),
    allRows((a, b) => supabase.from("parcours_week_reviews").select("week_number, updated_at").eq("user_id", uid).gte("updated_at", since).order("updated_at").order("id").range(a, b)),
  ]);
  return {
    feelings: [
      ...checkins.map((c) => ({ id: c.emotion, at: c.created_at })),
      ...moods.map((m) => ({ id: m.mood, at: m.updated_at })),
    ],
    achieved: achieved as PathData["achieved"],
    habits,
    habitChecks,
    parcoursDone: days,
    weekReviews: reviews,
  };
}

export type PathMonth = { key: string; label: string; lines: string[] };

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/**
 * Un résumé factuel par mois, du plus récent au plus ancien : des dates et des
 * comptes, sans comparaison ni interprétation. `progressOnly` laisse de côté les ressentis.
 */
export function buildPath(d: PathData, { progressOnly = false } = {}): PathMonth[] {
  const months = new Map<string, string[]>();
  const add = (month: string, line: string) => months.set(month, [...(months.get(month) ?? []), line]);
  const byMonth = <T,>(rows: T[], dateOf: (row: T) => string) => {
    const out = new Map<string, T[]>();
    for (const row of rows) {
      const month = dateOf(row).slice(0, 7);
      out.set(month, [...(out.get(month) ?? []), row]);
    }
    return out;
  };

  for (const g of [...d.achieved].sort((a, b) => Date.parse(b.achieved_at) - Date.parse(a.achieved_at))) {
    const day = new Date(g.achieved_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    add(dayOf(g.achieved_at).slice(0, 7), `Réussite le ${day} : ${g.title}`);
  }
  for (const r of d.weekReviews) add(dayOf(r.updated_at).slice(0, 7), `Bilan de la semaine ${r.week_number} noté`);
  for (const [month, rows] of byMonth(d.parcoursDone, (r) => dayOf(r.updated_at))) {
    add(month, plural(rows.length, "fiche du parcours terminée", "fiches du parcours terminées"));
  }
  for (const [month, rows] of byMonth(d.habitChecks, (c) => c.day)) {
    for (const h of d.habits) {
      const n = rows.filter((c) => c.habit_id === h.id).length;
      if (n) add(month, `${h.name} : coché ${n} fois`);
    }
  }
  if (!progressOnly) {
    for (const [month, rows] of byMonth(d.feelings, (f) => dayOf(f.at))) {
      add(month, `Ressentis notés : ${topFeelings(rows, "path").map((i) => i.text).join(", ")}`);
    }
  }

  return [...months]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, lines]) => {
      const [year, month] = key.split("-").map(Number);
      return { key, lines, label: new Date(year, month - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) };
    });
}

/* ─────────── Ressentis et ce qui a été fait le même jour ─────────── */

/**
 * Pour les jours affichés avec un ressenti : habitudes cochées et réussites de
 * ce jour-là. Une simple coïncidence de date, jamais présentée comme une cause.
 */
export async function fetchDayContext(uid: string, timestamps: string[]): Promise<Record<string, string[]>> {
  const days = [...new Set(timestamps.map(dayOf))].sort();
  if (!days.length) return {};
  const first = new Date(`${days[0]}T00:00:00`).toISOString();
  const [checks, habits, goals] = await Promise.all([
    supabase.from("habit_checks").select("habit_id, day").eq("user_id", uid).in("day", days),
    supabase.from("habits").select("id, name").eq("user_id", uid),
    supabase.from("personal_goals").select("title, achieved_at").eq("user_id", uid).eq("done", true).gte("achieved_at", first),
  ]);
  const failed = [checks, habits, goals].find((r) => r.error);
  if (failed) throw failed.error;
  const out: Record<string, string[]> = {};
  for (const day of days) {
    const lines = [
      ...(checks.data ?? []).filter((c) => c.day === day).flatMap((c) => habits.data?.find((h) => h.id === c.habit_id)?.name ?? []),
      ...(goals.data ?? []).filter((g) => g.achieved_at && dayOf(g.achieved_at) === day).map((g) => `Réussite : ${g.title}`),
    ];
    if (lines.length) out[day] = lines;
  }
  return out;
}
