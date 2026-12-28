export interface Step {
  text: string;
  /** Mini explication de ce que cette consigne change selon le style. */
  hint?: string;
}

/**
 * Émotions à forte charge proposant "respiration" ou "ancrage sensoriel".
 * Toutes les consignes sont lues dans la base (src/lib/emotionSteps.ts) :
 * elles font partie de l'accès complet et ne sont jamais livrées dans l'appli.
 */
const VARIANT_EMOTIONS = new Set(["panique", "hypervigilance", "rumination", "explosion"]);

export function hasStyleVariants(key: string): boolean {
  return VARIANT_EMOTIONS.has(key);
}
