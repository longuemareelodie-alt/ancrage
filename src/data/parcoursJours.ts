/**
 * Les 56 fiches quotidiennes de « Mon chemin vers moi », reprises telles quelles du document
 * de production fourni par la propriétaire le 15/12/2026 (.lovable/sources/nanah-programme-56-jours.md).
 * Les 48 séquences de semaine ne sont pas encore rédigées : elles ne figurent pas ici.
 */
export interface ParcoursJour {
  jour: number;
  semaine: number;
  titre: string;
  /** Nom de l'exercice guidé propre à ce jour. */
  exercice: string;
}

export interface ParcoursChamp {
  id: string;
  label: string;
}

export const PARCOURS_VERSION = 1;

/** Consigne commune à tous les exercices guidés. */
export const EXERCICE_CONSIGNE =
  "Décrire une situation concrète, noter ce qui est observé et distinguer les faits des interprétations.";

export const intentionDuJour = (titre: string) =>
  `Explorer le thème « ${titre.charAt(0).toLowerCase()}${titre.slice(1)} » avec curiosité, sans jugement et sans obligation de résultat.`;

export const CHAMP_EXERCICE: ParcoursChamp = { id: "exercice", label: "Mes notes pour cet exercice" };

export const CHAMPS_CARNET: ParcoursChamp[] = [
  { id: "carnet_observe", label: "Qu'est-ce que j'observe ?" },
  { id: "carnet_besoins", label: "Qu'est-ce que cela m'apprend sur mes besoins ?" },
  { id: "carnet_essayer", label: "Qu'aimerais-je essayer ou préserver ?" },
];

export const PRATIQUE_CONSIGNE = "Choisir une action de petite taille, facultative et adaptée à l'énergie du jour.";
export const CHAMP_PRATIQUE: ParcoursChamp = { id: "pratique", label: "Ma petite action, si je le souhaite" };

export const CHAMPS_TRACE: ParcoursChamp[] = [
  { id: "trace_declic", label: "Mon déclic du jour" },
  { id: "trace_besoin", label: "Mon besoin identifié" },
  { id: "trace_pas", label: "Mon prochain pas" },
];

export const CHAMPS_JOUR: ParcoursChamp[] = [CHAMP_EXERCICE, ...CHAMPS_CARNET, CHAMP_PRATIQUE, ...CHAMPS_TRACE];

export const CHAMPS_BILAN: ParcoursChamp[] = [
  { id: "decouvert", label: "Ce que j'ai découvert" },
  { id: "energie", label: "Ce qui m'a demandé le plus d'énergie" },
  { id: "utile", label: "Ce qui m'a été utile" },
  { id: "garder", label: "Ce que je souhaite garder" },
  { id: "prochain_pas", label: "Mon prochain pas, si je le souhaite" },
];

export const PARCOURS_JOURS: ParcoursJour[] = [
  { jour: 1, semaine: 1, titre: "Où est-ce que j'en suis aujourd'hui ?", exercice: "État des lieux personnel" },
  { jour: 2, semaine: 1, titre: "Mon histoire, mon parcours", exercice: "Ligne de vie" },
  { jour: 3, semaine: 1, titre: "Ce que je montre et ce que je ressens", exercice: "Deux colonnes : image extérieure et vécu intérieur" },
  { jour: 4, semaine: 1, titre: "Ce qui me pèse", exercice: "Inventaire des charges et leviers d'action" },
  { jour: 5, semaine: 1, titre: "Ce qui me fait du bien", exercice: "Inventaire des ressources" },
  { jour: 6, semaine: 1, titre: "Mes attentes envers moi-même", exercice: "Exigences à assouplir" },
  { jour: 7, semaine: 1, titre: "Mon premier bilan", exercice: "Bilan : découvertes, surprises et prochain pas" },
  { jour: 8, semaine: 2, titre: "Ma manière de penser", exercice: "Cartographie mentale" },
  { jour: 9, semaine: 2, titre: "Mon attention et ma concentration", exercice: "Journal d'observation de l'attention" },
  { jour: 10, semaine: 2, titre: "Ma relation au temps", exercice: "Temps estimé contre temps réel" },
  { jour: 11, semaine: 2, titre: "Mes déclencheurs de surcharge", exercice: "Carte des déclencheurs" },
  { jour: 12, semaine: 2, titre: "Mes besoins sensoriels et environnementaux", exercice: "Carte sensorielle" },
  { jour: 13, semaine: 2, titre: "Mes facilités et mes difficultés", exercice: "Forces, difficultés et adaptations" },
  { jour: 14, semaine: 2, titre: "Mon portrait de fonctionnement", exercice: "Portrait de fonctionnement v1" },
  { jour: 15, semaine: 3, titre: "Identifier mes émotions", exercice: "Météo intérieure" },
  { jour: 16, semaine: 3, titre: "Ce qui déclenche mes émotions", exercice: "Chaîne événement-pensée-émotion-réaction-besoin" },
  { jour: 17, semaine: 3, titre: "Mon dialogue intérieur", exercice: "Réécriture de phrases autocritiques" },
  { jour: 18, semaine: 3, titre: "Ma colère et mes frustrations", exercice: "Besoins et limites derrière la colère" },
  { jour: 19, semaine: 3, titre: "Ma tristesse et ma vulnérabilité", exercice: "Écriture libre facultative et ressources de soutien" },
  { jour: 20, semaine: 3, titre: "Mes émotions dans mes relations", exercice: "Carte relationnelle" },
  { jour: 21, semaine: 3, titre: "Ma boîte à outils émotionnelle", exercice: "Boîte à outils émotionnelle" },
  { jour: 22, semaine: 4, titre: "Où part mon énergie ?", exercice: "Classement énergivore/neutre/ressourçant" },
  { jour: 23, semaine: 4, titre: "Reconnaître mes signaux de fatigue", exercice: "Signaux physiques, émotionnels, mentaux et comportementaux" },
  { jour: 24, semaine: 4, titre: "M'autoriser à faire une pause", exercice: "Freins au repos et pause réaliste" },
  { jour: 25, semaine: 4, titre: "Mes limites personnelles", exercice: "Limites acceptables, conditionnelles et non souhaitées" },
  { jour: 26, semaine: 4, titre: "Arrêter de vouloir tout porter", exercice: "Carte des responsabilités" },
  { jour: 27, semaine: 4, titre: "Créer mes moments de récupération", exercice: "Menu de récupération 5/15/30 minutes" },
  { jour: 28, semaine: 4, titre: "Mon bilan énergétique", exercice: "Plan de préservation de l'énergie" },
  { jour: 29, semaine: 5, titre: "Qui suis-je en dehors de mes rôles ?", exercice: "Portrait des goûts et aspirations" },
  { jour: 30, semaine: 5, titre: "Mes valeurs", exercice: "Choix de cinq valeurs et exemples concrets" },
  { jour: 31, semaine: 5, titre: "Mes envies oubliées", exercice: "Liste de vingt envies" },
  { jour: 32, semaine: 5, titre: "Me libérer du regard des autres", exercice: "Attentes extérieures contre choix personnels" },
  { jour: 33, semaine: 5, titre: "Apprendre à dire non", exercice: "Phrases de refus respectueuses" },
  { jour: 34, semaine: 5, titre: "Retrouver confiance en moi", exercice: "Inventaire de compétences et réussites" },
  { jour: 35, semaine: 5, titre: "Ma boussole personnelle", exercice: "Boussole personnelle" },
  { jour: 36, semaine: 6, titre: "Mon quotidien actuel", exercice: "Photographie d'une journée" },
  { jour: 37, semaine: 6, titre: "Mes priorités réelles", exercice: "Tri essentiel/important/attente/suppression/délégation" },
  { jour: 38, semaine: 6, titre: "Mon organisation adaptée", exercice: "Choix d'un outil central" },
  { jour: 39, semaine: 6, titre: "Mes routines réalistes", exercice: "Trois routines avec version minimale" },
  { jour: 40, semaine: 6, titre: "Simplifier mon environnement", exercice: "Aménagement d'un espace" },
  { jour: 41, semaine: 6, titre: "Demander et accepter de l'aide", exercice: "Carte de soutien et demande concrète" },
  { jour: 42, semaine: 6, titre: "Mon système de vie", exercice: "Mode d'emploi du quotidien" },
  { jour: 43, semaine: 7, titre: "Ce que je souhaite faire évoluer", exercice: "Évaluation de domaines de vie" },
  { jour: 44, semaine: 7, titre: "Mes blocages", exercice: "Carte des obstacles" },
  { jour: 45, semaine: 7, titre: "Sortir du tout ou rien", exercice: "Version minimale/habituelle/idéale d'une action" },
  { jour: 46, semaine: 7, titre: "Décomposer mes objectifs", exercice: "Objectif découpé en étapes" },
  { jour: 47, semaine: 7, titre: "Accepter l'imperfection", exercice: "Seuil du suffisamment bien" },
  { jour: 48, semaine: 7, titre: "Mes réussites invisibles", exercice: "Journal des petites réussites" },
  { jour: 49, semaine: 7, titre: "Mon plan d'action personnel", exercice: "Plan d'action avec indicateur personnel" },
  { jour: 50, semaine: 8, titre: "Regarder le chemin parcouru", exercice: "Comparatif avant-maintenant" },
  { jour: 51, semaine: 8, titre: "Mes apprentissages", exercice: "Synthèse des apprentissages" },
  { jour: 52, semaine: 8, titre: "Mes outils essentiels", exercice: "Sélection des outils utiles" },
  { jour: 53, semaine: 8, titre: "Mes limites et mes engagements", exercice: "Cinq engagements réalistes" },
  { jour: 54, semaine: 8, titre: "Ma vision de la suite", exercice: "Projection à six mois" },
  { jour: 55, semaine: 8, titre: "Ma feuille de route personnelle", exercice: "Feuille de route 90 jours" },
  { jour: 56, semaine: 8, titre: "La lettre à moi-même", exercice: "Lettre à soi et bilan final" },
];

export const joursDeLaSemaine = (semaine: number) => PARCOURS_JOURS.filter((j) => j.semaine === semaine);
export const trouverJour = (jour: number) => PARCOURS_JOURS.find((j) => j.jour === jour) ?? null;
