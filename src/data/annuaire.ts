/** Annuaire utile : source unique pour « Annuaire » et la recherche de « Ressources ». */
export interface Resource {
  name: string;
  desc?: string;
  phone?: string;
  url?: string;
}

export const violences: Resource[] = [
  { name: "3919 — Violences Femmes Info", desc: "Anonyme et gratuit, 24/7", phone: "3919" },
  { name: "Police Secours", phone: "17" },
  { name: "Numéro d'urgence européen", phone: "112" },
  { name: "Solidarité Femmes", url: "https://www.solidaritefemmes.org" },
  { name: "Arrêtons les violences (gouv)", url: "https://arretonslesviolences.gouv.fr" },
  { name: "Tchat anonyme 24/7", url: "https://commentonsaime.fr" },
  { name: "France Victimes", phone: "116006", url: "https://www.france-victimes.fr" },
];

export const cancer: Resource[] = [
  { name: "Cancer Info — Ligue contre le cancer", phone: "0805 123 124", url: "https://www.ligue-cancer.net" },
  { name: "Institut National du Cancer", url: "https://www.e-cancer.fr" },
  { name: "RoseUp Association (femmes cancer)", url: "https://www.rose-up.fr" },
  { name: "Vivre Comme Avant (cancer du sein)", url: "https://vivrecommeavant.fr" },
  { name: "SAMU", phone: "15" },
  { name: "Maladies Rares Info Services", phone: "0156535281", url: "https://www.maladiesraresinfo.org" },
];

export const droits: Resource[] = [
  { name: "Service Public", url: "https://www.service-public.fr" },
  { name: "CAF", url: "https://www.caf.fr" },
  { name: "Ameli (Sécurité sociale)", url: "https://www.ameli.fr" },
  { name: "France Travail", url: "https://www.francetravail.fr" },
  { name: "Défenseur des Droits", phone: "09 69 39 00 00", url: "https://www.defenseurdesdroits.fr" },
  { name: "CIDFF — Droits des femmes", url: "https://fncidff.info" },
  { name: "Mes Droits Sociaux", url: "https://www.mesdroitssociaux.gouv.fr" },
  { name: "Aide juridictionnelle", url: "https://www.justice.fr/aide-juridictionnelle" },
];
