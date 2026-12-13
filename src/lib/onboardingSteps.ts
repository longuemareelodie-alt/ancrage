/**
 * Accueil progressif : quelles étapes poser, sans jamais redemander
 * une information déjà présente dans le profil. Rien n'est obligatoire.
 */
export type KnownProfile = {
  preferred_needs?: string[] | null;
  challenges?: string[] | null;
  organization_goal?: string[] | null;
  caregiver_role?: string | null;
  address_style?: string | null;
  childCount?: number;
};

/** Étapes du questionnaire (hors bienvenue 0, énergie 4 et choix final 8). */
export const QUESTION_STEPS = [1, 2, 3, 5, 6, 7] as const;
export const ENERGY_STEP = 4;
export const CHOICE_STEP = 8;

export function knownSteps(p: KnownProfile | null): Set<number> {
  const known = new Set<number>();
  if (!p) return known;
  if (p.preferred_needs?.length) known.add(1);
  if (p.challenges?.length) known.add(2);
  if (p.organization_goal?.length) known.add(3);
  if (p.caregiver_role) known.add(5);
  if (p.address_style) known.add(6);
  if ((p.childCount ?? 0) > 0) known.add(7);
  return known;
}

/** Étapes encore utiles à compléter plus tard (hors enfant : jamais réclamé). */
export function missingProfileSteps(p: KnownProfile | null): number[] {
  const known = knownSteps(p);
  return [1, 2, 3, 5, 6].filter((s) => !known.has(s));
}

/** Parcours visible : bienvenue, questions inconnues, énergie, choix final. */
export function onboardingPath(p: KnownProfile | null, mode: "full" | "complete"): number[] {
  const known = knownSteps(p);
  const questions = QUESTION_STEPS.filter((s) => !known.has(s));
  if (mode === "complete") return [...questions.filter((s) => s !== 7), CHOICE_STEP];
  const before = questions.filter((s) => s < ENERGY_STEP);
  const after = questions.filter((s) => s > ENERGY_STEP);
  return [0, ...before, ENERGY_STEP, ...after, CHOICE_STEP];
}

export function nextStep(path: number[], current: number): number | null {
  const i = path.indexOf(current);
  if (i < 0) return path[0] ?? null;
  return path[i + 1] ?? null;
}
