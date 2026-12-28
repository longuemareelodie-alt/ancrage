/**
 * Fiches de « Ressources » : une vue sur les contenus déjà présents (troubles et
 * annuaire). Aucun texte sur des droits, des aides, des conditions ou des montants
 * n'est ajouté ici, et aucune date de mise à jour n'est inventée.
 */
import { TROUBLES } from "@/data/troublesCatalog";
import { cancer, droits, violences, type Resource } from "@/data/annuaire";

export type ThemeId = "neuro" | "droits" | "sante" | "securite";

export const THEMES: { id: ThemeId; label: string }[] = [
  { id: "neuro", label: "Neuroatypie et handicap" },
  { id: "droits", label: "Droits et démarches" },
  { id: "sante", label: "Santé et maladie" },
  { id: "securite", label: "Violences et urgences" },
];

export type FicheLink = { label: string; desc?: string; url?: string; phone?: string };

export type Fiche = {
  id: string;
  theme: ThemeId;
  title: string;
  short?: string;
  summary?: string;
  links: FicheLink[];
  /** Mots qui désignent clairement cette fiche, pour la recherche et « Nanãh m'aide ». */
  keywords: string;
};

const KEYWORDS: Record<string, string> = {
  tsa: "tsa autisme autiste",
  tdah: "tdah hyperactivite attention",
  dys: "dys dyslexie dyspraxie dysphasie dyscalculie",
  tdi: "tdi trisomie deficience",
  tsl: "tsl tdl langage orthophoniste",
  "troubles-sensoriels": "sensoriel sensorielle",
  "Service Public": "service public",
  CAF: "caf allocations familiales",
  "Ameli (Sécurité sociale)": "ameli cpam securite sociale",
  "France Travail": "france travail chomage emploi",
  "Défenseur des Droits": "defenseur des droits",
  "CIDFF — Droits des femmes": "cidff",
  "Mes Droits Sociaux": "droits sociaux",
  "Aide juridictionnelle": "aide juridictionnelle avocat justice",
};

const slug = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const fromDirectory = (theme: ThemeId, list: Resource[]): Fiche[] =>
  list.map((r) => ({
    id: `annuaire-${slug(r.name)}`,
    theme,
    title: r.name,
    short: r.desc,
    links: [{ label: r.name, url: r.url, phone: r.phone }],
    keywords: KEYWORDS[r.name] ?? "",
  }));

export const FICHES: Fiche[] = [
  ...TROUBLES.map((t): Fiche => ({
    id: `trouble-${t.key}`,
    theme: "neuro",
    title: t.title,
    short: t.short,
    summary: t.summary,
    links: t.resources,
    keywords: KEYWORDS[t.key] ?? "",
  })),
  ...fromDirectory("droits", droits),
  ...fromDirectory("sante", cancer),
  ...fromDirectory("securite", violences),
];

/** Rubriques qui ont déjà leur propre écran. */
export const RUBRIQUES = [
  { to: "/lies-autrement/ressources", title: "Neuroatypie", desc: "TSA, TDAH, DYS, épilepsie… et les ressources françaises.", keywords: "neuroatypie handicap troubles autisme tdah dys" },
  { to: "/lies-autrement/lsf", title: "Langue des signes", desc: "Premiers signes, thèmes et flashcards.", keywords: "lsf signes communication" },
  { to: "/lies-autrement/activites", title: "Activités", desc: "Idées adaptées par âge et par besoin.", keywords: "activites jeux idees" },
  { to: "/lies-autrement/crise", title: "Gérer une crise", desc: "Étapes claires, à la maison ou dehors.", keywords: "crise colere" },
  { to: "/sante/ressources", title: "Annuaire utile", desc: "Numéros et liens essentiels en France.", keywords: "annuaire numeros urgence telephone" },
] as const;

export const normalize = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, " ").trim();

const words = (query: string) => normalize(query).split(/\s+/).filter((w) => w.length >= 2);

/** Chaque mot tapé doit se trouver dans le titre, le texte ou les liens. */
export const matches = (query: string, ...texts: (string | undefined)[]) => {
  const hay = normalize(texts.filter(Boolean).join(" "));
  return words(query).every((w) => hay.includes(w));
};

export const searchFiches = (query: string, list: Fiche[] = FICHES) =>
  list.filter((f) =>
    matches(query, f.title, f.short, f.summary, f.keywords, ...f.links.flatMap((l) => [l.label, l.desc, l.phone])));

/** Fiche désignée sans ambiguïté dans une phrase libre (mot-clé entier). */
export function ficheMentioned(text: string): Fiche | undefined {
  const said = ` ${normalize(text).split(/[^a-z0-9]+/).join(" ")} `;
  return FICHES.find((f) => {
    const keys = f.keywords.split(" ").filter((k) => k.length >= 3 && !GENERIC.has(k));
    return keys.some((k) => said.includes(` ${k} `));
  });
}

/** Trop courants pour désigner une fiche à eux seuls. */
const GENERIC = new Set(["public", "service", "familiales", "securite", "sociale", "sociaux", "droits", "des", "travail", "france", "emploi", "attention", "langage", "justice", "allocations"]);
