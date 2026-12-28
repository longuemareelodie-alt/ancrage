// Thèmes LSF. Les fiches (mots, gestes, illustrations) font partie de l'accès
// complet : elles sont lues dans la base (src/lib/lsfSigns.ts), jamais livrées ici.
// La progression (lsf_progress.sign_key) garde les mêmes clés.

export type LsfSign = {
  /** Clé stable utilisée comme identifiant en base (lsf_progress.sign_key) */
  key: string;
  /** Mot ou expression signée */
  label: string;
  /** Description du geste, en 1 phrase */
  gesture: string;
  /** Emoji de secours / décoration */
  emoji: string;
  /** Vignette de l'illustration, quand la fiche en a une */
  image: string | null;
};

export type LsfTheme = {
  slug: string;
  title: string;
  description: string;
  emoji: string;
};

export const LSF_THEMES: LsfTheme[] = [
  {
    slug: "bebe-besoins",
    title: "Bébé & besoins",
    description: "Les premiers signes du quotidien pour comprendre ce dont votre enfant a besoin.",
    emoji: "🍼",
  },
  {
    slug: "emotions",
    title: "Émotions",
    description: "Mettre des mots sur ce que ressent l'enfant — et ce que vous ressentez aussi.",
    emoji: "💗",
  },
  {
    slug: "routine",
    title: "Routine quotidienne",
    description: "Les signes pour rythmer la journée et anticiper les transitions.",
    emoji: "☀️",
  },
  {
    slug: "famille",
    title: "Famille & entourage",
    description: "Nommer les personnes qui comptent dans la vie de l'enfant.",
    emoji: "👨‍👩‍👧",
  },
];

export function getThemeBySlug(slug: string) {
  return LSF_THEMES.find((t) => t.slug === slug) ?? null;
}
