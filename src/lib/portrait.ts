/**
 * « Mon portrait » : corrections, informations masquées et prochaines pistes.
 * Les choix sont gardés dans le profil existant (personalization_prefs.portrait) :
 * les données d'origine ne sont jamais modifiées.
 * Les pistes suivent des règles fixes à partir de ce qui est noté, sans IA.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  feelingDayBounds, feelingLabel, heavyFeelingToday, nextGoalSteps, PORTRAIT_SECTIONS,
  type FactGroup, type PortraitData, type PortraitFacts, type PortraitItem, type SectionId,
} from "@/lib/personalContext";
import type { SpaceId } from "@/lib/spaces";

export type PortraitPrefs = {
  hidden: string[];
  corrections: Record<string, { text: string; source: string }>;
};

export function readPortraitPrefs(personalizationPrefs: unknown): PortraitPrefs {
  const root = personalizationPrefs && typeof personalizationPrefs === "object"
    ? (personalizationPrefs as { portrait?: { hidden?: unknown; corrections?: unknown } })
    : {};
  const hidden = Array.isArray(root.portrait?.hidden)
    ? root.portrait.hidden.filter((k): k is string => typeof k === "string")
    : [];
  const raw = root.portrait?.corrections && typeof root.portrait.corrections === "object"
    ? (root.portrait.corrections as Record<string, { text?: unknown; source?: unknown }>)
    : {};
  const corrections: PortraitPrefs["corrections"] = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value?.text === "string" && typeof value.source === "string") {
      corrections[key] = { text: value.text, source: value.source };
    }
  }
  return { hidden, corrections };
}

export const hideItem = (p: PortraitPrefs, key: string): PortraitPrefs =>
  ({ ...p, hidden: [...p.hidden.filter((k) => k !== key), key] });

export const showItem = (p: PortraitPrefs, key: string): PortraitPrefs =>
  ({ ...p, hidden: p.hidden.filter((k) => k !== key) });

/** Un texte vide, ou identique à l'original, retire la correction. */
export function correctItem(p: PortraitPrefs, key: string, text: string, source: string): PortraitPrefs {
  const corrections = { ...p.corrections };
  const value = text.trim().slice(0, 200);
  if (!value || value === source) delete corrections[key];
  else corrections[key] = { text: value, source };
  return { ...p, corrections };
}

export type ShownItem = PortraitItem & {
  /** Présent quand le texte affiché est une correction : ce que disent les notes aujourd'hui. */
  original?: string;
  /** Les notes ont changé depuis la correction. */
  changed?: boolean;
};
export type ShownGroup = Omit<FactGroup, "items"> & { items: ShownItem[] };

export function applyPortraitPrefs(facts: PortraitFacts, prefs: PortraitPrefs) {
  const hidden = new Map<string, PortraitItem>();
  const sections = {} as Record<SectionId, ShownGroup[]>;
  for (const id of PORTRAIT_SECTIONS) {
    sections[id] = facts[id].flatMap((g) => {
      const items = g.items.flatMap((item): ShownItem[] => {
        const correction = prefs.corrections[item.key];
        const shown = correction
          ? { key: item.key, text: correction.text, original: item.text, changed: correction.source !== item.text }
          : item;
        if (prefs.hidden.includes(item.key)) {
          hidden.set(item.key, { key: item.key, text: shown.text });
          return [];
        }
        return [shown];
      });
      return items.length ? [{ ...g, items }] : [];
    });
  }
  return { sections, hidden: [...hidden.values()] };
}

export type Lead = { key: string; text: string; why: string; to: string };

type ChallengeLead = { ids: string[]; space: SpaceId; key: string; text: string; to: string };

const CHALLENGE_LEADS: ChallengeLead[] = [
  { ids: ["tete-pleine", "par-quoi-commencer", "dispersion", "charge-mentale"], space: "moi", key: "lead:vider", to: "/pulse/vider-ma-tete",
    text: "Vider ta tête, puis ne garder qu'une chose pour maintenant." },
  { ids: ["oublis", "organisation", "rendez-vous"], space: "organisation", key: "lead:organisation", to: "/organisation",
    text: "Noter la prochaine chose à ne pas oublier." },
  { ids: ["retrouver", "eparpille", "administratif"], space: "famille", key: "lead:coffre", to: "/famille/coffre",
    text: "Ranger dans ton coffre un document que tu cherches souvent." },
];

/**
 * Trois pistes au plus, chacune avec sa raison. Une information masquée n'en
 * produit aucune, et un texte corrigé est repris tel qu'elle l'a corrigé.
 */
export function buildPortraitLeads(
  data: PortraitData,
  sections: Record<SectionId, ShownGroup[]>,
  prefs: PortraitPrefs,
  now = new Date(),
): Lead[] {
  const visible = PORTRAIT_SECTIONS.flatMap((id) => sections[id].flatMap((g) => g.items));
  if (!visible.length) return [];
  const active = (space: SpaceId) => data.activeSpaces.includes(space);
  const leads: Lead[] = [];

  const heavy = active("moi") ? heavyFeelingToday(data.feelings, now) : null;
  if (heavy) {
    const start = Date.parse(feelingDayBounds(now).start);
    const latest = data.feelings
      .filter((f) => Date.parse(f.at) >= start)
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
    if (latest && feelingLabel(latest.id) === heavy && !prefs.hidden.includes(`feeling:${latest.id}`)) {
      leads.push({ key: "lead:pause", text: "Faire une courte pause avant le reste.", why: `Tu as noté « ${heavy} » aujourd'hui.`, to: "/calme" });
    }
  }

  const steps = nextGoalSteps(data.goals);
  const openGoals = visible.filter((i) => i.key.startsWith("open:"));
  for (const goal of openGoals) {
    const next = steps.find((s) => `open:${s.id}` === goal.key);
    if (!next || prefs.hidden.includes(`step:${next.id}`)) continue;
    leads.push({ key: `lead:goal:${next.id}:${next.step}`, text: `Ta prochaine étape : « ${next.step} ».`, why: `Elle vient de ton objectif « ${goal.text} ».`, to: "/moi/objectifs" });
    break;
  }

  for (const rule of CHALLENGE_LEADS) {
    const declared = visible.find((i) => rule.ids.some((id) => i.key === `challenge:${id}`));
    if (declared && active(rule.space)) {
      leads.push({ key: rule.key, text: rule.text, why: `Tu as indiqué « ${declared.text} ».`, to: rule.to });
    }
  }

  const helpful = visible.find((i) => i.key.startsWith("review:") && /:(utile|garder)$/.test(i.key));
  if (helpful) {
    leads.push({ key: `lead:${helpful.key}`, text: `Reprendre ce qui t'a aidée : « ${helpful.text} ».`, why: "Tu l'as noté dans un bilan de la semaine.", to: "/avancer" });
  }

  if (!visible.some((i) => i.key === "pref:minutes") && !prefs.hidden.includes("pref:minutes")) {
    leads.push({ key: "lead:minutes", text: "Indiquer le temps que tu as, pour des propositions à ta mesure.", why: "Ton temps disponible n'est pas encore précisé.", to: "/aujourdhui?copilote=1" });
  }

  return leads.filter((l) => !prefs.hidden.includes(l.key)).slice(0, 3);
}

/** Relit le profil avant d'écrire : les autres préférences du compte sont conservées. */
export async function savePortraitPrefs(uid: string, change: (current: PortraitPrefs) => PortraitPrefs) {
  const { data, error } = await supabase.from("profiles").select("personalization_prefs").eq("user_id", uid).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Profil introuvable");
  const previous = data.personalization_prefs && typeof data.personalization_prefs === "object"
    ? (data.personalization_prefs as Record<string, unknown>)
    : {};
  const next = { ...previous, portrait: change(readPortraitPrefs(previous)) };
  const saved = await supabase.from("profiles").update({ personalization_prefs: next }).eq("user_id", uid).select("user_id");
  if (saved.error) throw saved.error;
  if (!saved.data?.length) throw new Error("Rien n'a été enregistré");
  return next;
}
