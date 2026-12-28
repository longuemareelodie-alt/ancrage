import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { Bell, ChevronDown, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { REMINDER_OFFSETS, dayKey } from "@/lib/organisation";
import {
  disableReminder, dueOf, editDemarche, enableReminder, removeDemarche, reminderOf, setDue, setFinished, themeLabel,
  type Demarche, type ReminderTask,
} from "@/lib/demarches";

type Props = {
  demarche: Demarche;
  tasks: ReminderTask[];
  remindersEnabled: boolean;
  open: boolean;
  onToggle: () => void;
  run: (job: (uid: string) => Promise<unknown>) => Promise<boolean>;
};

const field = "h-11 rounded-full border border-border bg-background px-3 text-sm text-foreground";
const pill = "min-h-11 rounded-full border border-border px-4 text-sm font-semibold text-foreground";

function AddLine({ label, placeholder, onAdd }: { label: string; placeholder: string; onAdd: (value: string) => Promise<boolean> }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="mt-2 flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const typed = value.trim();
        if (!typed) return;
        setValue("");
        if (!(await onAdd(typed.slice(0, 200)))) setValue(typed);
      }}
    >
      <Input value={value} onChange={(e) => setValue(e.target.value)} aria-label={label} placeholder={placeholder} className="h-11 min-w-0 rounded-full bg-background" />
      <Button type="submit" size="icon" variant="secondary" className="h-11 w-11 shrink-0 rounded-full" aria-label={`Ajouter : ${label}`}>
        <Plus className="h-4 w-4" />
      </Button>
    </form>
  );
}

function VaultPicker({ used, onPick }: { used: string[]; onPick: (id: string, name: string) => void }) {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["demarche-vault", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("vault_documents").select("id, name").eq("user_id", user!.id).order("name").limit(500);
      if (error) throw error;
      return data;
    },
  });
  const choices = (data ?? []).filter((d) => !used.includes(d.id));
  if (!choices.length) return null;
  return (
    <select
      aria-label="Choisir dans mon coffre-fort"
      value=""
      onChange={(e) => {
        const doc = choices.find((d) => d.id === e.target.value);
        if (doc) onPick(doc.id, doc.name);
      }}
      className={`${field} mt-2 w-full`}
    >
      <option value="">Choisir dans mon coffre-fort…</option>
      {choices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
    </select>
  );
}

export default function DemarcheCard({ demarche: d, tasks, remindersEnabled, open, onToggle, run }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const due = dueOf(d, tasks);
  // Saisie gardée à l'écran : une date tapée au clavier n'est enregistrée qu'une fois complète.
  const [draft, setDraft] = useState(due ?? "");
  useEffect(() => setDraft(due ?? ""), [due]);
  const reminder = reminderOf(d, tasks);
  const late = !d.doneAt && !!due && due < dayKey(new Date());
  const doneSteps = d.steps.filter((s) => s.done).length;
  const edit = (change: (current: Demarche) => Demarche) => run((uid) => editDemarche(uid, d.id, change));

  const lines = (kind: "steps" | "documents") =>
    d[kind].map((item) => {
      const checked = "done" in item ? item.done : item.ready;
      const inVault = "vaultId" in item && !!item.vaultId;
      return (
        <li key={item.id} className="flex items-start gap-3">
          <Checkbox
            checked={checked}
            aria-label={item.label}
            className="mt-3 h-5 w-5 rounded-full"
            onCheckedChange={() =>
              void edit((c) => kind === "steps"
                ? { ...c, steps: c.steps.map((s) => (s.id === item.id ? { ...s, done: !s.done } : s)) }
                : { ...c, documents: c.documents.map((s) => (s.id === item.id ? { ...s, ready: !s.ready } : s)) })
            }
          />
          <div className="min-w-0 flex-1 py-2.5">
            <p className={`break-words text-[15px] leading-snug ${checked ? "text-muted-foreground line-through" : "text-foreground"}`}>{item.label}</p>
            {inVault && <Link to="/famille/coffre" className="text-xs font-medium text-primary-dark">Depuis ton coffre-fort</Link>}
          </div>
          <button
            type="button"
            aria-label={`Retirer : ${item.label}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground"
            onClick={() => void edit((c) => ({ ...c, [kind]: c[kind].filter((s) => s.id !== item.id) }))}
          >
            <X className="h-4 w-4" />
          </button>
        </li>
      );
    });

  return (
    <article className="rounded-[20px] border border-border/70 bg-card">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block break-words text-[15px] font-semibold text-foreground">{d.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>{themeLabel(d.theme)}</span>
            {d.steps.length > 0 && <span>· {doneSteps}/{d.steps.length} étape{d.steps.length > 1 ? "s" : ""}</span>}
            {d.doneAt && <span>· Terminée le {format(parseISO(d.doneAt), "d MMM yyyy", { locale: fr })}</span>}
            {!d.doneAt && due && (
              <span className={late ? "font-semibold text-destructive" : ""}>
                · {late ? "Échéance passée" : "Échéance"} : {format(parseISO(due), "d MMM yyyy", { locale: fr })}
              </span>
            )}
            {!d.doneAt && reminder && <Bell className="h-3 w-3" aria-label="Rappel demandé" />}
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="space-y-5 border-t border-border/60 px-4 py-4">
          <section>
            <h3 className="text-sm font-semibold text-foreground">Étapes</h3>
            <ul>{lines("steps")}</ul>
            <AddLine
              label="Nouvelle étape"
              placeholder="Une étape à faire…"
              onAdd={(label) => edit((c) => ({ ...c, steps: [...c.steps, { id: crypto.randomUUID(), label, done: false }] }))}
            />
          </section>

          <section>
            <h3 className="text-sm font-semibold text-foreground">Documents nécessaires</h3>
            <ul>{lines("documents")}</ul>
            <AddLine
              label="Nouveau document"
              placeholder="Un document à préparer…"
              onAdd={(label) => edit((c) => ({ ...c, documents: [...c.documents, { id: crypto.randomUUID(), label, ready: false, vaultId: null }] }))}
            />
            <VaultPicker
              used={d.documents.flatMap((x) => (x.vaultId ? [x.vaultId] : []))}
              onPick={(vaultId, name) =>
                void edit((c) => ({ ...c, documents: [...c.documents, { id: crypto.randomUUID(), label: name, ready: true, vaultId }] }))}
            />
          </section>

          {!d.doneAt && (
            <section>
              <h3 className="text-sm font-semibold text-foreground">Échéance et rappel</h3>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  aria-label="Échéance"
                  value={draft}
                  onChange={(e) => {
                    const value = e.target.value;
                    setDraft(value);
                    if (value >= "2000" && value !== due) void run((uid) => setDue(uid, d.id, value));
                  }}
                  className={`${field} min-w-0 flex-1`}
                />
                {due && (
                  <button type="button" className={pill} onClick={() => void run((uid) => setDue(uid, d.id, null))}>Sans date</button>
                )}
              </div>
              {due ? (
                <>
                  <select
                    aria-label="Rappel"
                    value={reminder ? String(reminder.reminder_offset_hours) : ""}
                    onChange={(e) => {
                      // Lire tout de suite : la liste reprend son ancienne valeur avant l'enregistrement.
                      const value = e.target.value;
                      void run((uid) => value === "" ? disableReminder(uid, d.id) : enableReminder(uid, d.id, Number(value)));
                    }}
                    className={`${field} mt-2 w-full`}
                  >
                    <option value="">Pas de rappel</option>
                    {REMINDER_OFFSETS.map((o) => <option key={o.value} value={o.value}>Rappel : {o.label.toLowerCase()}</option>)}
                  </select>
                  {reminder && (
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      Ajouté à tes <Link to="/organisation" className="font-medium text-primary-dark">tâches</Link>.
                      {!remindersEnabled && " Tes rappels par e-mail sont désactivés : aucun message ne partira."}
                      {reminder.done && " La tâche est déjà cochée : aucun rappel ne partira."}
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-1.5 text-xs text-muted-foreground">Ajoute une date si tu veux un rappel. Rien n'est obligatoire.</p>
              )}
            </section>
          )}

          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11 rounded-full" onClick={() => void run((uid) => setFinished(uid, d.id, !d.doneAt))}>
              {d.doneAt ? "Rouvrir" : "Marquer comme terminée"}
            </Button>
            {confirmDelete ? (
              <>
                <Button variant="destructive" className="min-h-11 rounded-full" onClick={() => void run((uid) => removeDemarche(uid, d.id))}>
                  Confirmer la suppression
                </Button>
                <button type="button" className={pill} onClick={() => setConfirmDelete(false)}>Garder</button>
              </>
            ) : (
              <button type="button" className={`${pill} text-muted-foreground`} onClick={() => setConfirmDelete(true)}>Supprimer</button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
