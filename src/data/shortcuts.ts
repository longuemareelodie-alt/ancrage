/** Raccourcis proposés pour le bouton « + » et l'accueil : des liens vers l'existant. */
import {
  Brain, CalendarDays, CalendarPlus, ClipboardList, FolderLock, Heart, Moon, PenLine, Pill, Sprout, Target,
  Users, Wallet, BookHeart, type LucideIcon,
} from "lucide-react";

export type Shortcut = { id: string; to: string; label: string; icon: LucideIcon };

export const SHORTCUTS: Shortcut[] = [
  { id: "emotion", to: "/moi/emotions", label: "Noter une émotion", icon: Heart },
  { id: "journal", to: "/lies-autrement/journal", label: "Écrire dans mon journal", icon: PenLine },
  { id: "objectif", to: "/moi/objectifs", label: "Ajouter une priorité ou un objectif", icon: Target },
  { id: "apaisement", to: "/moi/apaisement", label: "M'apaiser maintenant", icon: Moon },
  { id: "support", to: "/autonomie/studio", label: "Créer un support", icon: Sprout },
  { id: "vider", to: "/pulse/vider-ma-tete", label: "Vider ma tête", icon: Brain },
  { id: "agenda", to: "/organisation", label: "Agenda et tâches", icon: CalendarDays },
  { id: "rdv", to: "/sante/rendez-vous", label: "Rendez-vous médicaux", icon: CalendarPlus },
  { id: "traitements", to: "/sante/medicaments", label: "Traitements", icon: Pill },
  { id: "demarches", to: "/ressources/demarches", label: "Mes démarches", icon: ClipboardList },
  { id: "famille", to: "/famille", label: "Ma famille", icon: Users },
  { id: "budget", to: "/budget", label: "Budget", icon: Wallet },
  { id: "coffre", to: "/famille/coffre", label: "Coffre-fort", icon: FolderLock },
  { id: "ressources", to: "/ressources", label: "Ressources", icon: BookHeart },
];

export const DEFAULT_SHORTCUTS = ["emotion", "journal", "objectif", "apaisement", "support", "vider"];

export function shortcutsFor(chosen: string[] | null): Shortcut[] {
  const list = (chosen ?? DEFAULT_SHORTCUTS).flatMap((id) => SHORTCUTS.find((s) => s.id === id) ?? []);
  return list.length ? list : shortcutsFor(null);
}

export function moveShortcut(ids: string[], id: string, step: -1 | 1) {
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
