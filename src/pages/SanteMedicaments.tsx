import { Fragment, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import SectionBlock from "@/components/SectionBlock";
import { ArrowLeft, Plus, Trash2, Save, Pill, Clock, X } from "lucide-react";
import { toast } from "sonner";
import MemberPicker, { type OwnMember } from "@/components/famille/MemberPicker";
import { findSameMedication, treatmentPeriod } from "@/lib/health";
import { dayKey } from "@/lib/organisation";

interface Medication {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  schedule_times: string[];
  active: boolean;
  notes: string;
  start_date: string | null;
  end_date: string | null;
  profile_id: string | null;
}

const empty = { name: "", dosage: "", frequency: "", schedule_times: [] as string[], notes: "", start_date: "", end_date: "", profile_id: null as string | null };

const action = "min-h-9 rounded-full border border-border px-3 text-xs font-semibold";

const SanteMedicaments = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<Medication[]>([]);
  const [editing, setEditing] = useState<typeof empty | null>(null);
  const [newTime, setNewTime] = useState("08:00");
  const [saving, setSaving] = useState(false);
  const [members, setMembers] = useState<OwnMember[]>([]);
  const [filter, setFilter] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [params, setParams] = useSearchParams();
  const [confirm, setConfirm] = useState<{ id: string; action: "stop" | "delete" } | null>(null);
  const [dates, setDates] = useState<{ id: string; start_date: string; end_date: string } | null>(null);

  const load = async () => {
    if (!user) return;
    const [list, family] = await Promise.all([
      supabase
        .from("medications")
        .select("id, name, dosage, frequency, schedule_times, active, notes, profile_id, start_date, end_date")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase.from("family_medical_profiles").select("id, first_name").eq("user_id", user.id).order("created_at"),
    ]);
    if (list.error || family.error) return setLoadState("error");
    setItems((list.data ?? []) as any);
    setMembers((family.data ?? []) as OwnMember[]);
    setLoadState("ready");
  };

  useEffect(() => { load(); }, [user]);

  // Depuis la fiche d'un membre : le formulaire s'ouvre déjà à son nom.
  const wanted = params.get("pour");
  useEffect(() => {
    if (!wanted || !members.some((m) => m.id === wanted)) return;
    setEditing({ ...empty, profile_id: wanted });
    setParams({}, { replace: true });
  }, [wanted, members, setParams]);

  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.first_name;
  const shown = filter ? items.filter((i) => i.profile_id === filter) : items;

  const today = dayKey(new Date());
  const twin = editing ? findSameMedication(items, editing.name, editing.profile_id) : undefined;
  const badDates = (start: string, end: string) => !!start && !!end && end < start;

  const save = async () => {
    if (!user || !editing || !editing.name) return;
    if (badDates(editing.start_date, editing.end_date)) return toast.error("La date de fin précède la date de début.");
    setSaving(true);
    const { error } = await supabase.from("medications").insert({
      user_id: user.id,
      name: editing.name,
      dosage: editing.dosage,
      frequency: editing.frequency,
      schedule_times: editing.schedule_times,
      notes: editing.notes,
      profile_id: editing.profile_id,
      start_date: editing.start_date || null,
      end_date: editing.end_date || null,
    });
    if (error) toast.error("Erreur lors de l'enregistrement");
    else {
      toast.success("Médicament ajouté ✨");
      setEditing(null);
      await load();
    }
    setSaving(false);
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("medications").delete().eq("id", id);
    setConfirm(null);
    if (error) return toast.error("Suppression impossible.");
    setItems((p) => p.filter((i) => i.id !== id));
  };

  /** Seuls le suivi et les dates changent ici : jamais le dosage ni la fréquence. */
  const update = async (id: string, fields: { active?: boolean; start_date?: string | null; end_date?: string | null }) => {
    if (!user) return false;
    const { error } = await supabase.from("medications").update(fields).eq("id", id).eq("user_id", user.id);
    if (error) { toast.error("Modification impossible."); return false; }
    await load();
    return true;
  };

  const saveDates = async () => {
    if (!dates) return;
    if (badDates(dates.start_date, dates.end_date)) return toast.error("La date de fin précède la date de début.");
    if (await update(dates.id, { start_date: dates.start_date || null, end_date: dates.end_date || null })) setDates(null);
  };

  const addTime = () => {
    if (!editing || !newTime) return;
    if (editing.schedule_times.includes(newTime)) return;
    setEditing({ ...editing, schedule_times: [...editing.schedule_times, newTime].sort() });
  };

  const removeTime = (t: string) => {
    if (!editing) return;
    setEditing({ ...editing, schedule_times: editing.schedule_times.filter((x) => x !== t) });
  };

  return (
    <div className="min-h-screen bg-background">
      <SectionBlock variant="blue">
        <button onClick={() => navigate("/sante")} className="mb-3 flex items-center gap-1 text-xs text-muted-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Retour
        </button>
        <h1 className="text-2xl font-bold">💊 Mes Médicaments</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tu recevras un rappel chaque jour aux horaires définis (email + notification).
        </p>
      </SectionBlock>

      <SectionBlock>
        {!editing && (
          <button
            onClick={() => setEditing(empty)}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
          >
            <Plus className="h-4 w-4" /> Ajouter un médicament
          </button>
        )}

        {editing && (
          <div className="mb-4 space-y-3 rounded-2xl bg-card p-4 shadow-sm">
            <MemberPicker
              members={members}
              value={editing.profile_id}
              onChange={(id) => setEditing({ ...editing, profile_id: id })}
              label="Pour qui ?"
              emptyLabel="Non précisé"
              hint="Ce choix ne se modifie plus ensuite. Les proches autorisés à voir la santé de ce membre verront ce traitement."
            />
            <input
              type="text"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              placeholder="Nom du médicament"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
            <input
              type="text"
              value={editing.dosage}
              onChange={(e) => setEditing({ ...editing, dosage: e.target.value })}
              placeholder="Dosage (ex : 500mg)"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
            <input
              type="text"
              value={editing.frequency}
              onChange={(e) => setEditing({ ...editing, frequency: e.target.value })}
              placeholder="Fréquence (ex : 2 fois par jour)"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Horaires de prise</p>
              <div className="flex gap-2">
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
                />
                <button onClick={addTime} className="rounded-lg bg-secondary px-3 py-2 text-xs font-medium">
                  + Ajouter
                </button>
              </div>
              {editing.schedule_times.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {editing.schedule_times.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary">
                      <Clock className="h-3 w-3" /> {t}
                      <button onClick={() => removeTime(t)}><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <textarea
              value={editing.notes}
              onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
              placeholder="Notes (avant/après repas...)"
              rows={2}
              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
            <div className="grid grid-cols-2 gap-2">
              {([["start_date", "Début (facultatif)"], ["end_date", "Fin (facultatif)"]] as const).map(([field, label]) => (
                <label key={field} className="text-xs text-muted-foreground">
                  {label}
                  <input type="date" value={editing[field]} onChange={(e) => setEditing({ ...editing, [field]: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none" />
                </label>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">Les dates sont un repère : les rappels ne s'arrêtent pas tout seuls.</p>
            {twin && (
              <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-xs text-secondary-foreground">
                « {twin.name} » est déjà suivi{nameOf(twin.profile_id) ? ` pour ${nameOf(twin.profile_id)}` : ""}. Vérifie avant de l'ajouter une deuxième fois.
              </p>
            )}
            <div className="flex gap-2">
              <button
                onClick={save}
                disabled={saving || !editing.name}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" /> {saving ? "..." : twin ? "Ajouter quand même" : "Enregistrer"}
              </button>
              <button onClick={() => setEditing(null)} className="rounded-lg bg-secondary px-4 py-2 text-xs font-medium">
                Annuler
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {items.some((i) => i.profile_id) && (
            <MemberPicker members={members} value={filter} onChange={setFilter} label="Voir" emptyLabel="Tout le monde" />
          )}
          {loadState === "error" && (
            <p role="alert" className="py-4 text-center text-sm">
              Impossible de charger les traitements.
              <button type="button" onClick={load} className="ml-2 font-semibold underline">Réessayer</button>
            </p>
          )}
          {loadState === "ready" && shown.length === 0 && !editing && (
            <p className="py-8 text-center text-sm text-muted-foreground">Aucun médicament enregistré.</p>
          )}
          {[...shown.filter((m) => m.active), ...shown.filter((m) => !m.active)].map((m, index) => {
            const period = treatmentPeriod(m.start_date, m.end_date, today);
            const fields: [string, string][] = [
              ["Dosage", m.dosage || "Non renseigné"],
              ["Fréquence", m.frequency || "Non renseignée"],
              ["Horaires", m.schedule_times.length ? m.schedule_times.join(", ") : "Non renseignés"],
              ["Période", period.text],
            ];
            return (
              <Fragment key={m.id}>
                {!m.active && index === shown.filter((x) => x.active).length && (
                  <h2 className="pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Suivis terminés</h2>
                )}
                <article aria-label={m.name} className={`rounded-2xl bg-card p-4 shadow-sm ${m.active ? "" : "opacity-70"}`}>
                  <div className="flex items-center gap-2">
                    <Pill className="h-4 w-4 shrink-0 text-primary" />
                    <p className="min-w-0 break-words text-sm font-semibold">{m.name}</p>
                    {nameOf(m.profile_id) && (
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground">{nameOf(m.profile_id)}</span>
                    )}
                  </div>
                  <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                    {fields.map(([label, value]) => (
                      <Fragment key={label}>
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="break-words">{value}</dd>
                      </Fragment>
                    ))}
                  </dl>
                  {m.active && period.ended && (
                    <p className="mt-2 rounded-lg bg-secondary px-3 py-2 text-xs">La date de fin notée est passée. Les rappels continuent tant que le suivi est actif.</p>
                  )}
                  {m.notes && <p className="mt-2 text-xs italic text-muted-foreground">{m.notes}</p>}

                  {dates?.id === m.id ? (
                    <div className="mt-3 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[11px] text-muted-foreground">Début
                          <input type="date" value={dates.start_date} onChange={(e) => setDates({ ...dates, start_date: e.target.value })} className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground" />
                        </label>
                        <label className="text-[11px] text-muted-foreground">Fin
                          <input type="date" value={dates.end_date} onChange={(e) => setDates({ ...dates, end_date: e.target.value })} className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground" />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setDates(null)} className={action}>Annuler</button>
                        <button type="button" onClick={() => void saveDates()} className={action}>Enregistrer les dates</button>
                      </div>
                    </div>
                  ) : confirm?.id === m.id ? (
                    <div className="mt-3 space-y-2">
                      <p className="text-xs">
                        {confirm.action === "stop"
                          ? "Nanãh n'enverra plus de rappels et garde la fiche. Cela ne change rien à ta prescription."
                          : "Supprimer définitivement cette fiche ?"}
                      </p>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setConfirm(null)} className={action}>Annuler</button>
                        <button type="button" className={action}
                          onClick={() => confirm.action === "stop" ? void update(m.id, { active: false }).then(() => setConfirm(null)) : void remove(m.id)}>
                          Confirmer
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => setDates({ id: m.id, start_date: m.start_date ?? "", end_date: m.end_date ?? "" })} className={action}>Dates</button>
                      {m.active
                        ? <button type="button" onClick={() => setConfirm({ id: m.id, action: "stop" })} className={action}>Terminer le suivi</button>
                        : <button type="button" onClick={() => void update(m.id, { active: true })} className={action}>Reprendre le suivi</button>}
                      <button type="button" onClick={() => setConfirm({ id: m.id, action: "delete" })} aria-label={`Supprimer ${m.name}`} className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              </Fragment>
            );
          })}
        </div>
      </SectionBlock>
    </div>
  );
};

export default SanteMedicaments;
