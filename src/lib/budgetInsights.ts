/**
 * Budget : calculs et réponses à partir des seules lignes et factures notées.
 * Aucun montant n'est deviné : quand une donnée manque, on le dit.
 * Règles fixes, sans IA ; rien n'est envoyé à un service extérieur.
 */
import { addMonths, differenceInCalendarDays, endOfMonth, format, parseISO, startOfMonth } from "date-fns";
import { fr } from "date-fns/locale";
import { budgetMonthKeyOf } from "@/lib/budgetMonth";

export type Kind = "income" | "fixed" | "variable";

export type Entry = {
  id: string;
  kind: Kind;
  category: string;
  label: string;
  amount_cents: number;
  month: string | null;
  created_at: string;
};

export type Bill = {
  id: string;
  label: string;
  amount_cents: number;
  due_date: string;
  is_paid: boolean;
  reminder_enabled: boolean;
  notes: string | null;
};

export const CATEGORIES: Record<Kind, { name: string; emoji: string }[]> = {
  income: [
    { name: "Salaire", emoji: "💼" },
    { name: "CAF", emoji: "🏛️" },
    { name: "Pension alimentaire", emoji: "👨‍👩‍👧" },
    { name: "Allocations", emoji: "🤱" },
    { name: "Freelance / Indépendante", emoji: "💻" },
    { name: "Remboursements", emoji: "💸" },
    { name: "Aides ponctuelles", emoji: "🤝" },
    { name: "Autres revenus", emoji: "✨" },
  ],
  fixed: [
    { name: "Loyer / Prêt", emoji: "🏠" },
    { name: "Eau", emoji: "💧" },
    { name: "Électricité", emoji: "⚡" },
    { name: "Gaz / Chauffage", emoji: "🔥" },
    { name: "Internet / TV", emoji: "📡" },
    { name: "Téléphone", emoji: "📱" },
    { name: "Assurances", emoji: "🛡️" },
    { name: "Mutuelle", emoji: "🏥" },
    { name: "Crédits", emoji: "🏦" },
    { name: "Abonnements", emoji: "📺" },
    { name: "Crèche / Nounou", emoji: "🍼" },
    { name: "Cantine / Périscolaire", emoji: "🍽️" },
    { name: "Impôts mensualisés", emoji: "📊" },
    { name: "Épargne automatique", emoji: "🌱" },
  ],
  variable: [
    { name: "Courses alimentaires", emoji: "🛒" },
    { name: "Pharmacie / Santé", emoji: "💊" },
    { name: "Essence / Transport", emoji: "⛽" },
    { name: "Animaux", emoji: "🐾" },
    { name: "École / Fournitures", emoji: "🎒" },
    { name: "Activités enfants", emoji: "🎨" },
    { name: "Vêtements", emoji: "👗" },
    { name: "Loisirs / Sorties", emoji: "🎭" },
    { name: "Restaurants", emoji: "🍽️" },
    { name: "Cadeaux", emoji: "🎁" },
    { name: "Beauté / Bien-être", emoji: "💆" },
    { name: "Maison / Déco", emoji: "🛋️" },
    { name: "Imprévus", emoji: "⚠️" },
    { name: "Divers", emoji: "📦" },
  ],
};

export const SAVINGS_CATEGORY = "Épargne automatique";
const CATCH_ALL = ["Divers", "Imprévus", "Autres revenus"];

export const emojiFor = (name: string): string =>
  Object.values(CATEGORIES).flat().find((c) => c.name === name)?.emoji ?? "•";

export const euro = (cents: number) =>
  (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 ? 2 : 0 });

export const fold = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** « 1 234,50 » → 123450 ; null si le montant n'est pas un nombre positif. */
export function parseAmount(value: string): number | null {
  const clean = value.replace(/[\s€]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const cents = Math.round(Number(clean) * 100);
  return cents > 0 && cents <= 2_000_000_000 ? cents : null;
}

const KEYWORDS: Record<Kind, [string, string[]][]> = {
  income: [
    ["Salaire", ["salaire", "paie", "paye"]],
    ["CAF", ["caf"]],
    ["Pension alimentaire", ["pension"]],
    ["Allocations", ["allocation", "aah", "aeeh", "apl"]],
    ["Freelance / Indépendante", ["freelance", "facture client", "honoraires", "vente"]],
    ["Remboursements", ["remboursement", "rembourse", "secu", "cpam"]],
  ],
  fixed: [
    ["Loyer / Prêt", ["loyer", "pret immo", "pret maison"]],
    ["Électricité", ["edf", "electricite", "totalenergies"]],
    ["Eau", ["eau", "veolia", "saur"]],
    ["Gaz / Chauffage", ["gaz", "engie", "chauffage", "fioul"]],
    ["Internet / TV", ["internet", "box", "fibre"]],
    ["Téléphone", ["telephone", "mobile", "forfait", "sfr", "bouygues"]],
    ["Assurances", ["assurance", "maif", "macif", "maaf", "axa"]],
    ["Mutuelle", ["mutuelle"]],
    ["Crédits", ["credit"]],
    ["Abonnements", ["abonnement", "netflix", "spotify", "disney", "prime", "salle de sport"]],
    ["Crèche / Nounou", ["creche", "nounou", "assistante maternelle"]],
    ["Cantine / Périscolaire", ["cantine", "periscolaire", "garderie"]],
    ["Impôts mensualisés", ["impot", "taxe"]],
    [SAVINGS_CATEGORY, ["epargne", "livret", "pel"]],
  ],
  variable: [
    ["Courses alimentaires", ["courses", "leclerc", "carrefour", "lidl", "aldi", "intermarche", "auchan", "boulangerie", "marche"]],
    ["Pharmacie / Santé", ["pharmacie", "medecin", "dentiste", "pediatre", "lunettes", "orthophoniste"]],
    ["Essence / Transport", ["essence", "gasoil", "carburant", "peage", "parking", "train", "bus", "sncf"]],
    ["Animaux", ["veterinaire", "croquettes", "litiere"]],
    ["École / Fournitures", ["ecole", "fournitures", "cartable", "livres scolaires"]],
    ["Activités enfants", ["activite", "danse", "foot", "judo", "piscine", "centre de loisirs"]],
    ["Vêtements", ["vetement", "chaussures", "kiabi", "h&m", "zara", "manteau"]],
    ["Restaurants", ["restaurant", "resto", "mcdo", "pizza"]],
    ["Loisirs / Sorties", ["cinema", "sortie", "zoo", "parc", "jeux"]],
    ["Cadeaux", ["cadeau", "anniversaire"]],
    ["Beauté / Bien-être", ["coiffeur", "beaute", "massage", "estheticienne"]],
    ["Maison / Déco", ["ikea", "bricolage", "leroy merlin", "meuble"]],
  ],
};

/** Catégorie proposée d'après le libellé (mots entiers) ; null si rien de net. */
export function suggestCategory(label: string, kind: Kind): string | null {
  const text = fold(label);
  const found = KEYWORDS[kind].find(([, words]) =>
    words.some((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[&]/g, "\\&")}s?($|[^a-z0-9])`).test(text)));
  return found?.[0] ?? null;
}

/** Pour les lignes rangées en « Divers » ou « Autres » : une meilleure place, à accepter ou non. */
export function reclassification(entry: Entry): string | null {
  if (!CATCH_ALL.includes(entry.category)) return null;
  const better = suggestCategory(entry.label, entry.kind);
  return better && better !== entry.category ? better : null;
}

const sum = <T extends { amount_cents: number }>(rows: T[]) => rows.reduce((s, r) => s + r.amount_cents, 0);
export const monthOf = (rows: Entry[], key: string) => rows.filter((e) => budgetMonthKeyOf(e) === key);
export const todayKey = (d: Date) => format(d, "yyyy-MM-dd");

export type MonthSummary = {
  key: string;
  income: number;
  fixed: number;
  variable: number;
  expenses: number;
  /** Revenus − lignes de dépenses : le même chiffre que sur les autres écrans. */
  balance: number;
  /** Factures du mois qui ne figurent pas déjà dans les lignes, plus les retards antérieurs. */
  billsToDeduct: Bill[];
  billsCents: number;
  available: number;
  hasIncome: boolean;
  hasData: boolean;
};

export function monthSummary(entries: Entry[], bills: Bill[], key: string, today = new Date()): MonthSummary {
  const list = monthOf(entries, key);
  const of = (kind: Kind) => sum(list.filter((e) => e.kind === kind));
  const income = of("income");
  const fixed = of("fixed");
  const variable = of("variable");

  // Une facture déjà notée en ligne (même libellé, même montant) n'est pas comptée deux fois.
  const lines = list.filter((e) => e.kind !== "income");
  const used = new Set<string>();
  const ofMonth = bills.filter((b) => b.due_date.slice(0, 7) === key).filter((b) => {
    const twin = lines.find((e) => !used.has(e.id) && e.amount_cents === b.amount_cents && fold(e.label) === fold(b.label));
    if (twin) used.add(twin.id);
    return !twin;
  });
  const late = key === todayKey(today).slice(0, 7) ? bills.filter((b) => !b.is_paid && b.due_date.slice(0, 7) < key) : [];
  const billsToDeduct = [...late, ...ofMonth];
  const billsCents = sum(billsToDeduct);
  const balance = income - fixed - variable;

  return {
    key, income, fixed, variable, expenses: fixed + variable, balance,
    billsToDeduct, billsCents, available: balance - billsCents,
    hasIncome: income > 0,
    hasData: list.length > 0 || billsToDeduct.length > 0,
  };
}

/** Factures non payées, en retard ou à venir dans les 45 jours. */
export function upcomingBills(bills: Bill[], today = new Date()) {
  const now = todayKey(today);
  return bills
    .filter((b) => !b.is_paid)
    .map((b) => ({ ...b, days: differenceInCalendarDays(parseISO(b.due_date), parseISO(now)), late: b.due_date < now }))
    .filter((b) => b.days <= 45)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
}

/** Prochaine date (après aujourd'hui) pour un jour du mois ; les mois courts s'arrêtent à leur dernier jour. */
export function nextPayDate(payDay: number, today = new Date()): Date {
  const at = (month: Date) => new Date(month.getFullYear(), month.getMonth(), Math.min(payDay, endOfMonth(month).getDate()));
  const thisMonth = at(startOfMonth(today));
  return todayKey(thisMonth) > todayKey(today) ? thisMonth : at(addMonths(startOfMonth(today), 1));
}

export type Estimate = {
  /** Date de la prochaine rentrée indiquée, ou null : on va alors jusqu'à la fin du mois. */
  payDate: Date | null;
  until: Date;
  days: number;
  available: number;
  laterBillsCents: number;
  perDay: number;
  perWeek: number;
};

/** Estimation pour le mois en cours. Null si aucun revenu n'est noté. */
export function estimate(entries: Entry[], bills: Bill[], payDay: number | null, today = new Date()): Estimate | null {
  const key = todayKey(today).slice(0, 7);
  const summary = monthSummary(entries, bills, key, today);
  if (!summary.hasIncome) return null;
  const payDate = payDay ? nextPayDate(payDay, today) : null;
  const until = payDate ?? endOfMonth(today);
  const days = Math.max(1, differenceInCalendarDays(until, today) + (payDate ? 0 : 1));
  // Rentrée le mois prochain : les factures dues avant elle sont aussi à couvrir.
  const later = payDate
    ? bills.filter((b) => !b.is_paid && b.due_date.slice(0, 7) > key && b.due_date < todayKey(payDate))
    : [];
  const laterBillsCents = sum(later);
  const available = summary.available - laterBillsCents;
  const perDay = available > 0 ? Math.floor(available / days) : 0;
  return { payDate, until, days, available, laterBillsCents, perDay, perWeek: Math.min(Math.max(0, available), perDay * 7) };
}

export type CategoryTotal = { name: string; value: number; share: number };

export function topCategories(entries: Entry[], key: string): CategoryTotal[] {
  const totals = new Map<string, number>();
  monthOf(entries, key).filter((e) => e.kind !== "income").forEach((e) => totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount_cents));
  const all = [...totals.values()].reduce((s, v) => s + v, 0);
  return [...totals].map(([name, value]) => ({ name, value, share: all ? Math.round((value / all) * 100) : 0 }))
    .sort((a, b) => b.value - a.value);
}

/** Catégories variables nettement au-dessus de la moyenne des mois précédents notés (3 au plus). */
export function aboveAverage(entries: Entry[], key: string) {
  const variable = entries.filter((e) => e.kind === "variable");
  const previous = [...new Set(variable.map(budgetMonthKeyOf))].filter((k) => k < key).sort().slice(-3);
  if (previous.length === 0) return [];
  return topCategories(variable, key)
    .map((c) => {
      const average = Math.round(sum(variable.filter((e) => e.category === c.name && previous.includes(budgetMonthKeyOf(e)))) / previous.length);
      return { name: c.name, value: c.value, average, months: previous.length };
    })
    .filter((c) => c.average > 0 && c.value > c.average * 1.2 && c.value - c.average >= 2000);
}

export type Risk = { level: "high" | "watch"; text: string };

export function risks(entries: Entry[], bills: Bill[], key: string, today = new Date()): Risk[] {
  const s = monthSummary(entries, bills, key, today);
  const out: Risk[] = [];
  if (s.hasIncome && s.available < 0) {
    out.push({ level: "high", text: `Dépenses et factures dépassent les revenus notés de ${euro(-s.available)}.` });
  } else if (s.hasIncome && s.available < s.income * 0.1) {
    out.push({ level: "watch", text: `Il reste moins de 10 % des revenus notés (${euro(s.available)}).` });
  }
  const late = upcomingBills(bills, today).filter((b) => b.late);
  if (late.length && key === todayKey(today).slice(0, 7)) {
    out.push({ level: "high", text: `${late.length} facture${late.length > 1 ? "s" : ""} en retard : ${euro(sum(late))}.` });
  }
  aboveAverage(entries, key).forEach((c) =>
    out.push({ level: "watch", text: `${c.name} : ${euro(c.value)}, au-dessus de ta moyenne (${euro(c.average)}).` }));
  return out;
}

export function history(entries: Entry[], bills: Bill[], today = new Date(), limit = 12) {
  const keys = [...new Set([...entries.map(budgetMonthKeyOf), ...bills.map((b) => b.due_date.slice(0, 7))])]
    .filter((k) => k <= todayKey(today).slice(0, 7))
    .sort()
    .slice(-limit)
    .reverse();
  return keys.map((key) => {
    const s = monthSummary(entries, bills, key, today);
    // Mêmes montants que la synthèse du mois : factures hors lignes comprises.
    return { key, label: format(parseISO(`${key}-01`), "MMMM yyyy", { locale: fr }), income: s.income, expenses: s.expenses + s.billsCents, balance: s.available };
  });
}

/** Somme facultative, arrondie à 5 €, d'environ 15 % du disponible. Null si la marge est trop faible. */
export function savingIdea(available: number, targetCents: number, savedCents: number) {
  const missing = targetCents - savedCents;
  if (missing <= 0) return null;
  const monthly = Math.min(missing, Math.floor((available * 0.15) / 500) * 500);
  if (monthly <= 0) return null;
  return { monthly, months: Math.ceil(missing / monthly) };
}

export type Answer = { text: string; details?: string[] };

export const QUESTIONS = ["Combien me reste-t-il ?", "Quelles sont mes prochaines échéances ?", "Où part mon argent ?", "Où puis-je économiser ?"];

export function answerBudget(
  question: string,
  data: { entries: Entry[]; bills: Bill[]; payDay: number | null },
  key: string,
  today = new Date(),
): Answer {
  const q = fold(question);
  const s = monthSummary(data.entries, data.bills, key, today);
  const month = format(parseISO(`${key}-01`), "MMMM yyyy", { locale: fr });
  const top = topCategories(data.entries, key);
  const has = (...words: string[]) => words.some((w) => q.includes(w));

  if (has("echeance", "facture", "a payer", "prelevement")) {
    const next = upcomingBills(data.bills, today);
    if (!next.length) return { text: "Aucune facture non payée n'est notée pour les 45 prochains jours." };
    return {
      text: `${next.length} facture${next.length > 1 ? "s" : ""} à payer, ${euro(sum(next))} au total.`,
      details: next.map((b) => `${b.label} : ${euro(b.amount_cents)}, ${b.late ? "en retard depuis le" : "le"} ${format(parseISO(b.due_date), "d MMMM", { locale: fr })}`),
    };
  }

  if (has("econom", "epargn", "reduire", "optimis", "gagner")) {
    const ideas = top.filter((c) => c.name !== SAVINGS_CATEGORY && data.entries.some((e) => e.kind === "variable" && e.category === c.name))
      .slice(0, 2)
      .map((c) => `${c.name} : ${euro(c.value)} notés. 10 % de moins représenterait ${euro(Math.round(c.value / 10))}.`);
    const subscriptions = top.find((c) => c.name === "Abonnements");
    if (subscriptions) ideas.push(`Abonnements : ${euro(subscriptions.value)}. Vérifie qu'ils te servent encore tous.`);
    aboveAverage(data.entries, key).forEach((c) => ideas.push(`${c.name} dépasse ta moyenne de ${euro(c.value - c.average)}.`));
    return ideas.length
      ? { text: "Des pistes, à toi de choisir :", details: ideas }
      : { text: `Il n'y a pas assez de dépenses notées en ${month} pour proposer une piste.` };
  }

  if (has("depass", "risque", "decouvert")) {
    const found = risks(data.entries, data.bills, key, today);
    if (found.length) return { text: "Points à surveiller :", details: found.map((r) => r.text) };
    return { text: s.hasIncome ? "Aucun risque repéré dans ce qui est noté." : `Aucun revenu noté en ${month} : je ne peux pas évaluer le risque.` };
  }

  // Mots entiers seulement : « combien » ne doit pas désigner « Bien-être ».
  const asked = q.split(/[^a-z]+/).map((w) => w.replace(/s$/, ""));
  const named = Object.values(CATEGORIES).flat().find((c) =>
    c.name !== "Autres revenus" &&
    fold(c.name).split(/[^a-z]+/).filter((w) => w.length > 3 && !["bien", "etre"].includes(w)).some((w) => asked.includes(w.replace(/s$/, ""))));
  if (named && named.name !== SAVINGS_CATEGORY) {
    const lines = monthOf(data.entries, key).filter((e) => e.category === named.name);
    return lines.length
      ? { text: `${named.name} en ${month} : ${euro(sum(lines))}.`, details: lines.map((e) => `${e.label} : ${euro(e.amount_cents)}`) }
      : { text: `Rien n'est noté dans « ${named.name} » en ${month}.` };
  }

  if (has("ou part", "ou va", "plus gros", "poste", "categorie", "depense")) {
    return top.length
      ? { text: `Tes dépenses notées en ${month} : ${euro(s.expenses)}. Les plus importantes :`, details: top.slice(0, 4).map((c) => `${c.name} : ${euro(c.value)} (${c.share} %)`) }
      : { text: `Aucune dépense n'est notée en ${month}.` };
  }

  if (has("revenu", "gagne", "rentree")) {
    return s.hasIncome
      ? { text: `Revenus notés en ${month} : ${euro(s.income)}.` }
      : { text: `Aucun revenu n'est noté en ${month}.` };
  }

  if (has("reste", "solde", "disponible", "jour", "semaine", "vivre", "combien")) {
    if (!s.hasIncome) return { text: `Aucun revenu n'est noté en ${month} : je ne peux pas calculer de solde. Ajoute tes revenus.` };
    const details = [`Revenus ${euro(s.income)} − dépenses ${euro(s.expenses)} − factures ${euro(s.billsCents)}`];
    const e = key === todayKey(today).slice(0, 7) ? estimate(data.entries, data.bills, data.payDay, today) : null;
    if (e) details.push(`Jusqu'au ${format(e.until, "d MMMM", { locale: fr })} : environ ${euro(e.perDay)} par jour (estimation).`);
    return { text: `Disponible en ${month} : ${euro(s.available)}.`, details };
  }

  return { text: "Je réponds seulement à partir de ton budget noté. Essaie par exemple :", details: QUESTIONS };
}

export type SavingsTarget = { targetCents: number; savedCents: number };
export type BudgetPrefs = { payDay: number | null; goals: Record<string, SavingsTarget> };

export function readBudgetPrefs(personalization: unknown): BudgetPrefs {
  const raw = (personalization as { budget?: Partial<BudgetPrefs> } | null)?.budget;
  const goals: Record<string, SavingsTarget> = {};
  Object.entries(raw?.goals ?? {}).forEach(([id, g]) => {
    if (Number.isInteger(g?.targetCents) && g.targetCents > 0) {
      goals[id] = { targetCents: g.targetCents, savedCents: Number.isInteger(g.savedCents) && g.savedCents > 0 ? g.savedCents : 0 };
    }
  });
  const payDay = raw?.payDay;
  return { payDay: Number.isInteger(payDay) && payDay! >= 1 && payDay! <= 31 ? payDay! : null, goals };
}
