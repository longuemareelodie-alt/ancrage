/**
 * Préférences d'affichage du compte (`personalization_prefs.interface`) :
 * confort visuel, modules du menu, raccourcis et accueil. Rien n'est activé par
 * défaut : sans choix, l'application reste comme avant.
 */
import { useSyncExternalStore } from "react";
import { asRecord, updatePrefs } from "@/lib/profilePrefs";

export type TextSize = "normal" | "large" | "xlarge";

export type InterfacePrefs = {
  textSize: TextSize;
  contrast: boolean;
  reduceMotion: boolean;
  /** Cartes rangées hors du Menu. */
  hiddenMenu: string[];
  /** `null` : raccourcis d'origine. */
  shortcuts: string[] | null;
  homeAdapted: boolean;
  /** Masque la phrase du jour et les mots doux de l'accueil. */
  quietHome: boolean;
};

export const DEFAULT_INTERFACE: InterfacePrefs = {
  textSize: "normal", contrast: false, reduceMotion: false,
  hiddenMenu: [], shortcuts: null, homeAdapted: false, quietHome: false,
};

/** Cartes du Menu qu'on peut ranger. Les quatre premières portent le nom d'un espace. */
export const MENU_MODULES = [
  { id: "organisation", label: "Calendrier et tâches" },
  { id: "sante", label: "Santé de la famille" },
  { id: "autonomie", label: "Autonomie et supports" },
  { id: "business", label: "Business" },
  { id: "budget", label: "Budget" },
  { id: "coffre", label: "Coffre-fort" },
  { id: "ressources", label: "Ressources" },
  { id: "lies", label: "Liés autrement" },
  { id: "echanges", label: "Échanges" },
] as const;

const strings = (value: unknown) => (Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === "string"))] : null);

export function readInterfacePrefs(prefs: unknown): InterfacePrefs {
  const raw = asRecord(asRecord(prefs).interface);
  const menuIds: readonly string[] = MENU_MODULES.map((m) => m.id);
  const shortcuts = strings(raw.shortcuts);
  return {
    textSize: raw.textSize === "large" || raw.textSize === "xlarge" ? raw.textSize : "normal",
    contrast: raw.contrast === true,
    reduceMotion: raw.reduceMotion === true,
    hiddenMenu: (strings(raw.hiddenMenu) ?? []).filter((id) => menuIds.includes(id)),
    shortcuts: shortcuts?.length ? shortcuts : null,
    homeAdapted: raw.homeAdapted === true,
    quietHome: raw.quietHome === true,
  };
}

/* ---------- Affichage ---------- */

const DISPLAY_KEY = "nanah_display";

export function applyDisplay(p: Pick<InterfacePrefs, "textSize" | "contrast" | "reduceMotion">) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (p.textSize === "normal") root.removeAttribute("data-text-size");
  else root.setAttribute("data-text-size", p.textSize);
  if (p.contrast) root.setAttribute("data-contrast", "more");
  else root.removeAttribute("data-contrast");
  root.classList.toggle("reduce-motion", p.reduceMotion);
}

/** Avant le premier affichage : la copie de l'appareil évite un saut de taille. */
export function bootDisplay() {
  try {
    const cached = localStorage.getItem(DISPLAY_KEY);
    if (cached) applyDisplay(readInterfacePrefs({ interface: JSON.parse(cached) }));
  } catch { /* copie illisible : affichage d'origine */ }
}

/* ---------- État partagé ---------- */

let current = DEFAULT_INTERFACE;
let revision = 0;
let pending = 0;
const listeners = new Set<() => void>();

function set(next: InterfacePrefs) {
  current = next;
  applyDisplay(next);
  try {
    const { textSize, contrast, reduceMotion } = next;
    localStorage.setItem(DISPLAY_KEY, JSON.stringify({ textSize, contrast, reduceMotion }));
  } catch { /* sans copie locale */ }
  listeners.forEach((l) => l());
}

export const getInterfacePrefs = () => current;
/** Repère pris avant une lecture : une réponse qui croise un réglage en cours est ignorée. */
export const interfaceRevision = () => revision;

export function publishInterfacePrefs(prefs: unknown, readAt = revision) {
  if (readAt === revision && pending === 0) set(readInterfacePrefs(prefs));
}

export function clearInterfacePrefs() {
  revision++;
  set(DEFAULT_INTERFACE);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useInterfacePrefs = () => useSyncExternalStore(subscribe, getInterfacePrefs, getInterfacePrefs);

/** Appliqué tout de suite, annulé si le compte ne l'a pas enregistré. */
export async function saveInterfacePrefs(uid: string, patch: Partial<InterfacePrefs>) {
  const before = current;
  revision++;
  pending++;
  set({ ...current, ...patch });
  try {
    await updatePrefs(uid, (previous) => ({
      ...previous,
      interface: { ...readInterfacePrefs(previous), ...patch },
    }));
  } catch (e) {
    // Seuls les réglages de cet essai reviennent en arrière.
    set({ ...current, ...Object.fromEntries(Object.keys(patch).map((k) => [k, before[k as keyof InterfacePrefs]])) });
    throw e;
  } finally {
    pending--;
    revision++;
  }
}

/**
 * Revient à l'affichage et au Copilote d'origine. Les espaces choisis, les
 * rappels et les données personnelles ne sont pas concernés.
 */
export async function resetPreferences(uid: string) {
  await updatePrefs(uid, ({ interface: _display, copilot: _copilot, ...kept }) => kept);
  clearInterfacePrefs();
}
