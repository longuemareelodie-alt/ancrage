/**
 * Trame « Mon chemin vers moi » fournie par la propriétaire le 15/12/2026.
 * Le détail des semaines fait partie de l'accès complet : il est lu dans la base
 * (src/lib/parcoursContent.ts), jamais livré ici.
 */
export interface ParcoursSemaine {
  numero: number;
  titre: string;
  intention: string;
  points: string[];
  resultat: string;
}

export const PARCOURS_TITRE = "Mon chemin vers moi";
export const PARCOURS_SOUS_TITRE = "8 semaines pour me retrouver, me comprendre et avancer.";
