// Catalogue des activités "Activités & lien" (Module 6).
// Filtré par tranche d'âge et par trouble/handicap.

export type AgeRange =
  | "0-12m"
  | "1-3a"
  | "3-6a"
  | "6-9a"
  | "9-12a"
  | "12a+";

export type TroubleTag =
  | "tsa"
  | "tdah"
  | "dys"
  | "surdite"
  | "moteur"
  | "hypersensibilite"
  | "tous";

export type Difficulty = "facile" | "moyen" | "evolutif";

export type Activity = {
  id: string;
  isFree: boolean;
  age: AgeRange;
  troubles: TroubleTag[];
  title: string;
  goal: string;
  material: string;
  steps: string[];
  duration: string;
  difficulty: Difficulty;
};

export const AGE_LABELS: Record<AgeRange, string> = {
  "0-12m": "👶 0–12 mois",
  "1-3a": "🐣 1–3 ans",
  "3-6a": "🧒 3–6 ans",
  "6-9a": "👦 6–9 ans",
  "9-12a": "🧑 9–12 ans",
  "12a+": "🧑‍🦱 12 ans et +",
};

export const TROUBLE_LABELS: Record<TroubleTag, string> = {
  tsa: "TSA",
  tdah: "TDAH",
  dys: "DYS",
  surdite: "Surdité",
  moteur: "Handicap moteur",
  hypersensibilite: "Hypersensibilité",
  tous: "Tous troubles",
};

// Le contenu des activités est lu depuis la base (table `child_activities`),
// protégé par compte : il ne doit pas revenir dans ce fichier.
