/**
 * Structure des fiches de « Mon chemin vers moi ». Les 56 fiches et leurs consignes,
 * fournies par la propriétaire, font partie de l'accès complet : elles sont lues
 * dans la base (src/lib/parcoursContent.ts), jamais livrées ici.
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

/** Identifiants des réponses enregistrées ; les libellés viennent de la base. */
export const ID_EXERCICE = "exercice";
export const IDS_CARNET = ["carnet_observe", "carnet_besoins", "carnet_essayer"];
export const ID_PRATIQUE = "pratique";
export const IDS_TRACE = ["trace_declic", "trace_besoin", "trace_pas"];
export const IDS_JOUR = [ID_EXERCICE, ...IDS_CARNET, ID_PRATIQUE, ...IDS_TRACE];
export const IDS_BILAN = ["decouvert", "energie", "utile", "garder", "prochain_pas"];
