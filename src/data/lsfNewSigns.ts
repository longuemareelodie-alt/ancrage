// 80 nouveaux signes LSF — 20 par thème. Les fiches sont lues dans la base
// (src/lib/lsfSigns.ts) : elles font partie de l'accès complet.

export type LsfNewSign = {
  key: string;
  label: string;
  gesture: string;
  emoji: string;
  themeSlug: "bebe-besoins" | "emotions" | "routine" | "famille";
};

export type LsfNewThemeMeta = {
  slug: LsfNewSign["themeSlug"];
  title: string;
  emoji: string;
};

export const LSF_NEW_THEMES: LsfNewThemeMeta[] = [
  { slug: "bebe-besoins", title: "Bébé & besoins", emoji: "🍼" },
  { slug: "emotions", title: "Émotions", emoji: "💗" },
  { slug: "routine", title: "Routine quotidienne", emoji: "☀️" },
  { slug: "famille", title: "Famille & entourage", emoji: "👨‍👩‍👧" },
];

export function filterNewSigns<T extends LsfNewSign>(signs: T[], theme: string | "all", query: string): T[] {
  const q = query.trim().toLowerCase();
  return signs.filter((s) => {
    if (theme !== "all" && s.themeSlug !== theme) return false;
    if (!q) return true;
    return s.label.toLowerCase().includes(q) || s.gesture.toLowerCase().includes(q);
  });
}
