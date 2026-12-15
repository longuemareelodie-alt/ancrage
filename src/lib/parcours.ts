/** Règles du parcours « Mon chemin vers moi » : progression libre, jamais d'échec. */
export type ParcoursStatus = "not_started" | "in_progress" | "done" | "paused";
export type ParcoursAnswers = Record<string, string>;

export const STATUS_LABEL: Record<ParcoursStatus, string> = {
  not_started: "Non commencée",
  in_progress: "En cours",
  done: "Terminée",
  paused: "En pause",
};

/** Écrire dans une fiche la met « en cours » ; une fiche terminée le reste. */
export function statusAfterEdit(current: ParcoursStatus): ParcoursStatus {
  return current === "done" ? "done" : "in_progress";
}

/** Une fiche peut être terminée même vide : aucune réponse n'est exigée. */
export function canMarkDone(_answers: ParcoursAnswers): boolean {
  return true;
}

/** On reprend à la dernière fiche consultée, sans forcer le jour suivant. */
export function resumeDay(entries: { day_number: number; last_opened_at: string | null }[]): number | null {
  let best: { day: number; at: number } | null = null;
  for (const e of entries) {
    if (!e.last_opened_at) continue;
    const at = Date.parse(e.last_opened_at);
    if (Number.isNaN(at)) continue;
    if (!best || at > best.at) best = { day: e.day_number, at };
  }
  return best?.day ?? null;
}

/** Ne garde que les champs connus, en texte ; les champs vides ne sont pas enregistrés. */
export function cleanAnswers(raw: unknown, allowedIds: string[]): ParcoursAnswers {
  const out: ParcoursAnswers = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const id of allowedIds) {
    const v = (raw as Record<string, unknown>)[id];
    if (typeof v === "string" && v.trim() !== "") out[id] = v;
  }
  return out;
}

export function parseDayParam(value: string | undefined): number | null {
  if (!value || !/^\d{1,2}$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= 56 ? n : null;
}

export function parseWeekParam(value: string | undefined): number | null {
  if (!value || !/^\d$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= 8 ? n : null;
}
