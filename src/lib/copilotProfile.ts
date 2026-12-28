import type { BrainState } from "@/hooks/usePulseState";
import type { PulseDomain } from "@/data/pulseMascots";
import { matchesReviewTomorrow, reviewMaximumMinutes, type PreviousDayReview } from "@/lib/dayReview";

export type CopilotPreferences = {
  availableMinutes: number | null;
  guidance: "essentiel" | "contexte";
  /** Absent : ton doux, celui d'origine. */
  tone?: "direct";
  /** Types de suggestions que la personne ne veut plus voir. */
  muted?: string[];
};

/** Les rendez-vous, tâches et priorités restent toujours proposés. */
export const MUTABLE_SUGGESTIONS = [
  { id: "habitude", label: "Habitudes" },
  { id: "objectif", label: "Étapes d'objectifs" },
  { id: "business", label: "Relances d'activité" },
  { id: "famille", label: "Vaccins, documents et santé de la famille" },
];

export type CopilotProfile = {
  /** Vrai seulement si « L'essentiel » a été enregistré. */
  compact?: boolean;
  caregiverRole: string | null;
  challenges: string[];
  organizationGoals: string[];
  personalGoals: string[];
  preferences: CopilotPreferences;
};

export const EMPTY_COPILOT_PROFILE: CopilotProfile = {
  caregiverRole: null,
  challenges: [],
  organizationGoals: [],
  personalGoals: [],
  preferences: { availableMinutes: null, guidance: "essentiel" },
};

const MINUTES = new Set([5, 10, 20, 30, 60]);

export function readCopilotPreferences(value: unknown): CopilotPreferences {
  const root = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const raw = root.copilot && typeof root.copilot === "object"
    ? root.copilot as Record<string, unknown>
    : {};
  const minutes = typeof raw.availableMinutes === "number" && MINUTES.has(raw.availableMinutes)
    ? raw.availableMinutes
    : null;
  const muted = Array.isArray(raw.muted)
    ? raw.muted.filter((id): id is string => MUTABLE_SUGGESTIONS.some((s) => s.id === id))
    : [];
  return {
    availableMinutes: minutes,
    guidance: raw.guidance === "contexte" ? "contexte" : "essentiel",
    ...(raw.tone === "direct" ? { tone: "direct" as const } : {}),
    ...(muted.length ? { muted } : {}),
  };
}

export function readDayPriorities(value: unknown): { text: string; index: number }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry, index) => {
    if (!entry || typeof entry !== "object") return [];
    const item = entry as { text?: unknown; done?: unknown };
    const text = typeof item.text === "string" ? item.text.trim() : "";
    return text && item.done !== true ? [{ text, index }] : [];
  });
}

export type RankableAction = {
  id: string;
  source: string;
  label: string;
  minutes: number;
  domain: PulseDomain | null;
  weight: number;
};

type RankOptions = {
  brainState: BrainState | null;
  skipped: Set<string>;
  profile: CopilotProfile;
  previousReview?: PreviousDayReview | null;
  skipCounts?: Readonly<Record<string, number>>;
  /** Fatigue ou débordement notés aujourd'hui par la personne. */
  heavyToday?: boolean;
  /** Trois engagements fixes ou davantage : alléger seulement les actions souples. */
  busyToday?: boolean;
};

const maxMinutesFor = (state: BrainState | null) => {
  if (state === "ko") return 5;
  if (state === "sature") return 10;
  if (state === "moyen") return 20;
  return 999;
};

const GOAL_DOMAINS: Record<string, PulseDomain[]> = {
  sante: ["sante"],
  documents: ["admin"],
  maison: ["maison"],
  activite: ["argent"],
  famille: ["ecole", "sante"],
  vider: ["moi"],
};

const normalized = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase();

/** Une préférence ne départage que des actions de même urgence : elle ne masque jamais une échéance. */
function affinity(action: RankableAction, profile: CopilotProfile) {
  let score = 0;
  const preferredDomains = new Set(profile.organizationGoals.flatMap((goal) => GOAL_DOMAINS[goal] ?? []));
  if (action.domain && preferredDomains.has(action.domain)) score += 2;
  const label = normalized(action.label);
  const words = new Set(label.split(/[^a-z0-9]+/).filter((word) => word.length >= 5));
  if (profile.personalGoals.some((goal) => {
    const text = normalized(goal);
    return [...words].some((word) => text.includes(word));
  })) score += 1;
  return score;
}

export function selectCopilotActions<T extends RankableAction>(
  items: T[],
  { brainState, skipped, profile, previousReview = null, skipCounts = {}, heavyToday = false, busyToday = false }: RankOptions,
): T[] {
  const available = profile.preferences.availableMinutes;
  const maximum = Math.min(maxMinutesFor(brainState), available ?? 999);
  const reviewMaximum = reviewMaximumMinutes(previousReview);
  // L'état choisi à la main l'emporte toujours sur l'émotion notée.
  const gentleMaximum = Math.min(reviewMaximum, !brainState && heavyToday ? 10 : 999, busyToday ? 10 : 999);
  const fits = items.filter((item) => {
    const urgentOrFixed = item.weight <= 2;
    return item.minutes <= maximum && (urgentOrFixed || item.minutes <= gentleMaximum);
  });
  const strict = brainState === "ko" || brainState === "sature" || available !== null || gentleMaximum < 999;
  const pool = fits.length || strict ? fits : items;
  return [...pool].sort((a, b) =>
    Number(skipped.has(a.id)) - Number(skipped.has(b.id)) ||
    a.weight - b.weight ||
    (skipCounts[a.id] ?? 0) - (skipCounts[b.id] ?? 0) ||
    Number(matchesReviewTomorrow(b, previousReview)) - Number(matchesReviewTomorrow(a, previousReview)) ||
    affinity(b, profile) - affinity(a, profile) ||
    a.minutes - b.minutes
  );
}

/** Les habitudes restent optionnelles et passent après une journée déjà remplie. */
export function canSuggestHabits(
  brainState: BrainState | null,
  scheduledCount: number,
  pendingPriorities: number,
) {
  return (brainState === "go" || brainState === "moyen") && scheduledCount < 3 && pendingPriorities === 0;
}
