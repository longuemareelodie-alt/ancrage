import { Fragment, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import SectionBlock from "@/components/SectionBlock";
import { ArrowLeft, Plus, Trash2, Calendar, MapPin, Bell, Save, CalendarPlus, Download } from "lucide-react";
import { toast } from "sonner";
import { buildGoogleCalendarUrl, downloadICS } from "@/lib/calendarExport";
import VoiceDictationButton from "@/components/VoiceDictationButton";
import MemberPicker, { type OwnMember } from "@/components/famille/MemberPicker";
import { format } from "date-fns";

interface Appointment {
  id: string;
  title: string;
  appointment_at: string;
  location: string;
  notes: string;
  profile_id: string | null;
}

const empty = { title: "", date: "", time: "", location: "", notes: "", profile_id: null as string | null };

const SanteRendezVous = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<Appointment[]>([]);
  const [editing, setEditing] = useState<typeof empty | null>(null);
  const [saving, setSaving] = useState(false);

  const [members, setMembers] = useState<OwnMember[]>([]);
  const [agenda, setAgenda] = useState<{ id: string; title: string; event_date: string }[]>([]);
  const [filter, setFilter] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [params, setParams] = useSearchParams();

  const load = async () => {
    if (!user) return;
    const [list, family, events] = await Promise.all([
      supabase
        .from("appointments")
        .select("id, title, appointment_at, location, notes, profile_id")
        .eq("user_id", user.id)
        .order("appointment_at", { ascending: true }),
      supabase.from("family_medical_profiles").select("id, first_name").eq("user_id", user.id).order("created_at"),
      supabase.from("agenda_events").select("id, title, event_date").eq("user_id", user.id)
        .gte("event_date", format(new Date(), "yyyy-MM-dd")).order("event_date"),
    ]);
    if (list.error || family.error) return setLoadState("error");
    setItems((list.data ?? []) as any);
    setMembers((family.data ?? []) as OwnMember[]);
    setAgenda(events.data ?? []);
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
  /** Ce qui est déjà noté le jour choisi, pour ne pas le saisir deux fois. */
  const sameDay = editing?.date
    ? [
        ...items.filter((a) => format(new Date(a.appointment_at), "yyyy-MM-dd") === editing.date),
        ...agenda.filter((e) => e.event_date === editing.date),
      ]
    : [];

  const visible = filter ? items.filter((i) => i.profile_id === filter) : items;
  const now = Date.now();
  const next = visible.filter((i) => new Date(i.appointment_at).getTime() >= now);
  const done = visible.filter((i) => new Date(i.appointment_at).getTime() < now).reverse();

  const save = async () => {
    if (!user || !editing || !editing.title || !editing.date || !editing.time) return;
    setSaving(true);
    const iso = new Date(`${editing.date}T${editing.time}`).toISOString();
    const { error } = await supabase.from("appointments").insert({
      user_id: user.id,
      title: editing.title,
      appointment_at: iso,
      location: editing.location,
      notes: editing.notes,
      profile_id: editing.profile_id,
    });
    if (error) toast.error("Erreur lors de l'enregistrement");
    else {
      toast.success("Rendez-vous enregistré ✨");
      setEditing(null);
      await load();
    }
    setSaving(false);
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("appointments").delete().eq("id", id);
    if (error) return toast.error("Suppression impossible.");
    setItems((p) => p.filter((i) => i.id !== id));
  };

  return (
    <div className="min-h-screen bg-background">
      <SectionBlock variant="blue">
        <button onClick={() => navigate("/sante")} className="mb-3 flex items-center gap-1 text-xs text-muted-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Retour
        </button>
        <h1 className="text-2xl font-bold">📅 Mes Rendez-vous</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tu recevras un rappel par email <strong>24h</strong> et <strong>1h</strong> avant chaque RDV.
        </p>
      </SectionBlock>

      <SectionBlock>
        {!editing && (
          <button
            onClick={() => setEditing(empty)}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
          >
            <Plus className="h-4 w-4" /> Nouveau rendez-vous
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
              hint="Ce choix ne se modifie plus ensuite. Les proches autorisés à voir l'agenda de ce membre verront ce rendez-vous."
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="Ex : Médecin généraliste"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
              <VoiceDictationButton
                onText={(t) => setEditing({ ...editing, title: t })}
                label="Dicter le rendez-vous"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="date"
                value={editing.date}
                onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
              <input
                type="time"
                value={editing.time}
                onChange={(e) => setEditing({ ...editing, time: e.target.value })}
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            {sameDay.length > 0 && (
              <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-xs text-secondary-foreground">
                Déjà noté ce jour-là : {sameDay.map((e) => e.title).join(", ")}
              </p>
            )}
            <input
              type="text"
              value={editing.location}
              onChange={(e) => setEditing({ ...editing, location: e.target.value })}
              placeholder="Lieu (optionnel)"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
            <div className="flex items-start gap-2">
              <textarea
                value={editing.notes}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                placeholder="Notes (optionnel)"
                rows={3}
                className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
              <VoiceDictationButton
                onText={(t) => setEditing({ ...editing, notes: editing.notes ? `${editing.notes} ${t}` : t })}
                label="Dicter les notes"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={save}
                disabled={saving || !editing.title || !editing.date || !editing.time}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" /> {saving ? "..." : "Enregistrer"}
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
              Impossible de charger les rendez-vous.
              <button type="button" onClick={load} className="ml-2 font-semibold underline">Réessayer</button>
            </p>
          )}
          {loadState === "ready" && next.length === 0 && !editing && (
            <p className="py-6 text-center text-sm text-muted-foreground">Aucun rendez-vous prévu.</p>
          )}
          {[...next, ...done].map((a, index) => {
            const d = new Date(a.appointment_at);
            const past = d.getTime() < Date.now();
            return (
              <Fragment key={a.id}>
              {index === next.length && <h2 className="pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Passés</h2>}
              <div className={`rounded-2xl bg-card p-4 shadow-sm ${past ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{a.title}</p>
                    {nameOf(a.profile_id) && <p className="text-xs font-medium text-muted-foreground">Pour {nameOf(a.profile_id)}</p>}
                    <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar className="h-3 w-3" />
                      {d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} à{" "}
                      {d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                    </div>
                    {a.location && (
                      <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3" /> {a.location}
                      </div>
                    )}
                    {a.notes && <p className="mt-2 text-xs text-muted-foreground">{a.notes}</p>}
                    {!past && (
                      <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary">
                        <Bell className="h-3 w-3" /> Rappels actifs
                      </div>
                    )}
                    {!past && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <a
                          href={buildGoogleCalendarUrl({
                            title: a.title,
                            startISO: a.appointment_at,
                            location: a.location,
                            notes: a.notes,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-[11px] font-medium text-secondary-foreground hover:bg-secondary/80"
                        >
                          <CalendarPlus className="h-3 w-3" /> Google Agenda
                        </a>
                        <button
                          onClick={() =>
                            downloadICS(
                              {
                                title: a.title,
                                startISO: a.appointment_at,
                                location: a.location,
                                notes: a.notes,
                              },
                              `${a.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.ics`,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-[11px] font-medium text-secondary-foreground hover:bg-secondary/80"
                        >
                          <Download className="h-3 w-3" /> .ics (Apple/Outlook)
                        </button>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => remove(a.id)}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              </Fragment>
            );
          })}
        </div>
      </SectionBlock>
    </div>
  );
};

export default SanteRendezVous;
