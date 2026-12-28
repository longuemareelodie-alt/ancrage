/**
 * Avant toute création ou modification proposée par le Copilote : on montre ce
 * qui va être enregistré, la personne ajuste puis confirme. « Annuler » n'écrit rien.
 */
import { useState, type FormEvent } from "react";
import type { Known } from "@/lib/helpNow";
import { addNeed, createNote, createTask, planRelance, postponeTasks } from "@/lib/copilotActions";
import { nextDayKey } from "@/lib/dayPlan";

export type Pending =
  | { kind: "task" | "note" | "need"; text: string }
  | { kind: "relance"; text: string; contactId: string; contactName: string; current: string | null }
  | { kind: "lighten"; tasks: { id: string; title: string }[] };

export type Receipt = { message: string; to?: string; linkLabel?: string };

const field = "w-full min-h-[44px] rounded-[14px] border border-border/70 bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary/60";
const chip = (on: boolean) => `min-h-[40px] rounded-full border px-3 text-xs font-medium ${on ? "border-primary bg-primary/10 text-foreground" : "border-border/70 text-muted-foreground"}`;

const TITLES: Record<Pending["kind"], string> = {
  task: "Créer cette tâche ?",
  note: "Créer cette note ?",
  need: "Ajouter à tes besoins ?",
  relance: "Modifier cette relance ?",
  lighten: "Reporter à demain ?",
};

const CopilotConfirm = ({ pending, uid, today, emailReminders, similar, onDone, onCancel }: {
  pending: Pending;
  uid: string;
  today: string;
  emailReminders: boolean;
  /** Éléments proches déjà enregistrés : on le dit avant de créer. */
  similar: Known[];
  onDone: (receipt: Receipt) => void;
  onCancel: () => void;
}) => {
  const [text, setText] = useState(pending.kind === "lighten" ? "" : pending.text.trim().slice(0, 200));
  const [due, setDue] = useState<string | null>(pending.kind === "relance" ? today : null);
  const [custom, setCustom] = useState(false);
  const [reminder, setReminder] = useState<number | null>(null);
  const [chosen, setChosen] = useState<string[]>(pending.kind === "lighten" ? pending.tasks.map((x) => x.id) : []);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const tomorrow = nextDayKey(today);
  const duplicate = pending.kind === "task" && similar.length > 0;

  const ready = pending.kind === "lighten" ? chosen.length > 0 : !!text.trim() && (pending.kind !== "relance" || !!due);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      if (pending.kind === "task") {
        await createTask(uid, { title: text, due, reminder: emailReminders ? reminder : null });
        onDone({ message: `Tâche « ${text.trim()} » ajoutée.`, to: "/organisation", linkLabel: "Voir mes tâches" });
      } else if (pending.kind === "note") {
        await createNote(uid, text);
        onDone({ message: "Note enregistrée.", to: "/organisation", linkLabel: "Voir mon organisation" });
      } else if (pending.kind === "need") {
        await addNeed(uid, text);
        onDone({ message: "Ajouté à tes besoins." });
      } else if (pending.kind === "relance") {
        await planRelance(uid, pending.contactId, text, due!);
        onDone({ message: `Relance de ${pending.contactName} enregistrée.`, to: "/business/relances", linkLabel: "Voir mes relances" });
      } else {
        const { moved, failed: missed } = await postponeTasks(uid, chosen, today);
        if (!moved) throw new Error("Rien n'a été déplacé");
        onDone({
          message: `${moved} tâche${moved > 1 ? "s reportées" : " reportée"} à demain.${missed ? ` ${missed} n'${missed > 1 ? "ont" : "a"} pas bougé.` : ""}`,
          to: "/organisation",
          linkLabel: "Voir mes tâches",
        });
      }
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} aria-label={TITLES[pending.kind]} className="space-y-3 rounded-[16px] border border-primary/30 bg-card px-4 py-3">
      <p className="text-sm font-semibold text-foreground">{TITLES[pending.kind]}</p>

      {duplicate && (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {similar.map((k, i) => <li key={`${i}-${k.label}`}>{k.label}</li>)}
        </ul>
      )}

      {pending.kind === "lighten" ? (
        <>
          <ul className="space-y-1">
            {pending.tasks.map((task) => (
              <li key={task.id}>
                <label className="flex min-h-[40px] items-center gap-3 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={chosen.includes(task.id)}
                    onChange={(e) => setChosen((ids) => (e.target.checked ? [...ids, task.id] : ids.filter((id) => id !== task.id)))}
                  />
                  <span className="min-w-0 break-words">{task.title}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Seules les tâches cochées changent de date. Les rendez-vous et l'urgent ne bougent pas.</p>
        </>
      ) : (
        <>
          {pending.kind === "relance" && pending.current && (
            <p className="text-xs text-muted-foreground">Remplacera la prochaine action actuelle : « {pending.current} ».</p>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={200}
            aria-label={pending.kind === "task" ? "Titre de la tâche" : pending.kind === "relance" ? "Prochaine action" : "Texte"}
            className={`${field} resize-none`}
          />
        </>
      )}

      {pending.kind === "relance" && (
        <label className="block text-xs font-semibold text-foreground">
          Date de relance
          <input type="date" value={due ?? ""} min={today} onChange={(e) => setDue(e.target.value || null)} className={`${field} mt-1`} />
        </label>
      )}

      {pending.kind === "task" && (
        <>
          <fieldset>
            <legend className="text-xs font-semibold text-foreground">Pour quand ?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {([["Sans date", null], ["Aujourd'hui", today], ["Demain", tomorrow]] as const).map(([label, value]) => (
                <button key={label} type="button" aria-pressed={!custom && due === value} onClick={() => { setCustom(false); setDue(value); }} className={chip(!custom && due === value)}>
                  {label}
                </button>
              ))}
              <button type="button" aria-pressed={custom} onClick={() => { setCustom(true); setDue(null); }} className={chip(custom)}>Autre date</button>
            </div>
            {custom && (
              <input type="date" aria-label="Date de la tâche" min={today} onChange={(e) => setDue(/^\d{4}-/.test(e.target.value) ? e.target.value : null)} className={`${field} mt-2`} />
            )}
          </fieldset>
          {due && (emailReminders ? (
            <fieldset>
              <legend className="text-xs font-semibold text-foreground">Un rappel par e-mail ?</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {([["Sans rappel", null], ["Le jour même", 0], ["La veille", 24]] as const).map(([label, value]) => (
                  <button key={label} type="button" aria-pressed={reminder === value} onClick={() => setReminder(value)} className={chip(reminder === value)}>
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="text-xs text-muted-foreground">Tes rappels par e-mail sont coupés dans les Réglages : aucun e-mail ne partira.</p>
          ))}
        </>
      )}

      {failed && <p role="alert" className="text-xs text-foreground">Rien n'a été enregistré. Tu peux réessayer.</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={!ready || saving} className="min-h-[44px] flex-1 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {saving ? "J'enregistre…" : duplicate ? "Ajouter quand même" : "Confirmer"}
        </button>
        <button type="button" disabled={saving} onClick={onCancel} className="min-h-[44px] rounded-full border border-border/70 px-4 text-sm font-semibold text-muted-foreground">
          Annuler
        </button>
      </div>
    </form>
  );
};

export default CopilotConfirm;
