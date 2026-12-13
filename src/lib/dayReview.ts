export type PreviousDayReview = {
  mood: string | null;
  intensity: number | null;
  tomorrow: string | null;
  unfinishedCount: number;
};

export type StoredDayReview = {
  review_saved_at: string | null;
  mood: string | null;
  intensity: number | null;
  review_tomorrow: string | null;
  review_unfinished_count: number | null;
};

/** Seule une ligne explicitement enregistrée comme bilan influence le copilote. */
export function readPreviousDayReview(row: StoredDayReview | null | undefined): PreviousDayReview | null {
  if (!row?.review_saved_at) return null;
  return {
    mood: row.mood,
    intensity: row.intensity,
    tomorrow: row.review_tomorrow,
    unfinishedCount: Math.max(0, row.review_unfinished_count ?? 0),
  };
}

/** Un signal de charge, jamais un diagnostic ni un ressenti supposé. */
export function isOverloadedReview(review: PreviousDayReview | null) {
  if (!review) return false;
  return (review.mood === "Épuisée" && review.unfinishedCount >= 1) ||
    (review.mood === "Fatiguée" && review.unfinishedCount >= 3) ||
    ((review.intensity ?? 0) >= 4 && review.unfinishedCount >= 2);
}

export function reviewMaximumMinutes(review: PreviousDayReview | null) {
  if (!review) return 999;
  if (isOverloadedReview(review) || review.mood === "Épuisée") return 10;
  if (review.mood === "Fatiguée") return 20;
  return 999;
}

const normalized = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase();

/** Le souhait libre pour demain ne crée rien : il rapproche seulement une tâche déjà existante. */
export function matchesReviewTomorrow(action: { label: string }, review: PreviousDayReview | null) {
  if (!review?.tomorrow?.trim()) return false;
  const label = normalized(action.label);
  const words = new Set(normalized(review.tomorrow).split(/[^a-z0-9]+/).filter((word) => word.length >= 5));
  return [...words].some((word) => label.includes(word));
}
