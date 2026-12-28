import type { ActionStyle } from "@/lib/actionStyle";

export interface Step {
  text: string;
  /** Mini explication de ce que cette consigne change selon le style. */
  hint?: string;
}

export interface StepVariant {
  free: Step[];
  // Les étapes supplémentaires sont lues dans la base (src/lib/emotionLockedSteps.ts).
}

export type EmotionStyleVariants = {
  breathing: StepVariant;
  sensory: StepVariant;
};

const B = (text: string, hint?: string): Step => ({ text, hint });

/**
 * Variantes "respiration" vs "ancrage sensoriel" pour les pages émotions
 * à forte charge. Si la préférence est "any", on retombe sur les étapes
 * issues d'i18n (par défaut côté EmotionDetail).
 */
export const EMOTION_STYLE_VARIANTS: Record<string, EmotionStyleVariants> = {
  panique: {
    breathing: {
      free: [
        B("Inspire 4 secondes par le nez", "Active le nerf vague et freine l'alerte."),
        B("Expire 6 secondes par la bouche", "L'expiration longue calme le rythme cardiaque."),
      ],
    },
    sensory: {
      free: [
        B("Regarde autour de toi", "Sortir du tunnel mental en réactivant la vue."),
        B("Nomme 5 objets que tu vois", "Forcer le langage coupe la spirale émotionnelle."),
      ],
    },
  },
  hypervigilance: {
    breathing: {
      free: [
        B("Inspire 3 secondes", "Inspiration courte pour ne pas suractiver."),
        B("Expire 6 secondes, lèvres pincées", "Le souffle freiné apaise le système en alerte."),
      ],
    },
    sensory: {
      free: [
        B("Regarde 3 choses autour de toi", "Re-scanner l'espace dit au cerveau : pas de danger."),
        B("Écoute 2 sons précis", "Cible l'attention au lieu de balayer en alerte."),
      ],
    },
  },
  rumination: {
    breathing: {
      free: [
        B("Inspire 4 secondes", "Pose un cadre régulier pour casser la boucle."),
        B("Expire 8 secondes en soufflant doucement", "L'expiration longue dilue la pensée."),
      ],
    },
    sensory: {
      free: [
        B("Fixe un point devant toi", "Stabilise le regard pour stabiliser le mental."),
        B("Décris-le mentalement (couleur, forme)", "La description occupe la zone qui rumine."),
      ],
    },
  },
  explosion: {
    breathing: {
      free: [
        B("Inspire profondément par le nez", "Crée de l'espace avant la décharge."),
        B("Expire fort par la bouche, longuement", "Le souffle long évacue la tension thoracique."),
      ],
    },
    sensory: {
      free: [
        B("Serre tes poings 5 secondes", "Décharger la tension par le muscle, pas la voix."),
        B("Relâche d'un coup", "Le contraste signale au corps : la pression baisse."),
      ],
    },
  },
};

export function hasStyleVariants(key: string): boolean {
  return key in EMOTION_STYLE_VARIANTS;
}

export function getStyleVariant(
  key: string,
  style: ActionStyle,
): StepVariant | null {
  const v = EMOTION_STYLE_VARIANTS[key];
  if (!v) return null;
  if (style === "breathing") return v.breathing;
  if (style === "sensory") return v.sensory;
  return null;
}
