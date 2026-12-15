/**
 * Trame « Mon chemin vers moi » fournie par la propriétaire le 15/12/2026.
 * Affichage seul : les séquences et exercices détaillés ne sont pas encore rédigés,
 * rien ne doit être inventé ici.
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

export const PARCOURS_SEMAINES: ParcoursSemaine[] = [
  {
    numero: 1,
    titre: "Faire connaissance avec moi",
    intention: "Point de départ : où j’en suis aujourd’hui.",
    points: [
      "Faire le point sur ma vie actuelle.",
      "Identifier ce qui me pèse et ce qui me fait du bien.",
      "Distinguer mes besoins de mes obligations.",
      "Poser une intention personnelle.",
    ],
    resultat: "Mon état des lieux personnel.",
  },
  {
    numero: 2,
    titre: "Comprendre mon fonctionnement",
    intention: "Apprendre à lire mes propres signaux.",
    points: [
      "Identifier mes modes de fonctionnement.",
      "Comprendre mes sources de surcharge.",
      "Repérer mes facilités et mes difficultés.",
      "Identifier mes besoins d’organisation et de stimulation.",
    ],
    resultat: "Ma carte de fonctionnement personnel.",
  },
  {
    numero: 3,
    titre: "Accueillir mes émotions",
    intention: "Mettre des mots sur ce qui se passe en moi.",
    points: [
      "Identifier mes émotions.",
      "Repérer les situations déclenchantes.",
      "Comprendre mes réactions sans me juger.",
      "Construire ma boîte à outils émotionnelle.",
    ],
    resultat: "Mon guide personnel pour traverser les émotions.",
  },
  {
    numero: 4,
    titre: "Retrouver mon énergie",
    intention: "Arrêter de fonctionner uniquement en mode survie.",
    points: [
      "Identifier ce qui consomme mon énergie.",
      "Repérer mes besoins de récupération.",
      "Apprendre à reconnaître mes limites.",
      "Construire des moments de respiration réalistes.",
    ],
    resultat: "Ma carte énergétique et mes ressources.",
  },
  {
    numero: 5,
    titre: "Reprendre ma place",
    intention: "Faire de la place à mes besoins et à mes envies.",
    points: [
      "Identifier mes valeurs.",
      "Distinguer mes envies des attentes extérieures.",
      "Travailler mes limites personnelles.",
      "Apprendre à exprimer mes besoins.",
    ],
    resultat: "Ma boussole personnelle.",
  },
  {
    numero: 6,
    titre: "Construire un quotidien qui me ressemble",
    intention: "Passer de la surcharge à une organisation adaptée.",
    points: [
      "Identifier ce qui doit réellement être fait.",
      "Adapter mon organisation à mon énergie.",
      "Créer des routines souples.",
      "Répartir les responsabilités et simplifier.",
    ],
    resultat: "Mon système de quotidien personnalisé.",
  },
  {
    numero: 7,
    titre: "Oser avancer",
    intention: "Retrouver ma capacité à agir.",
    points: [
      "Identifier ce qui me bloque.",
      "Décomposer mes objectifs.",
      "Expérimenter sans rechercher la perfection.",
      "Transformer mes envies en petits pas concrets.",
    ],
    resultat: "Mon plan d’action personnel.",
  },
  {
    numero: 8,
    titre: "Faire le point et continuer",
    intention: "Reconnaître mon évolution et préparer la suite.",
    points: [
      "Comparer mon point de départ à aujourd’hui.",
      "Identifier mes changements et mes apprentissages.",
      "Repérer les outils qui me sont utiles.",
      "Construire mon plan pour les prochaines semaines.",
    ],
    resultat: "Mon bilan d’évolution et ma feuille de route.",
  },
];
