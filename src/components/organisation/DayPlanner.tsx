import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { addDays, format, isToday, isTomorrow, isYesterday } from "date-fns";
import { fr } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { Checkbox } from "@/components/ui/checkbox";
import LoadError from "@/components/LoadError";
import { toast } from "sonner";
import { CalendarClock, ChevronLeft, ChevronRight, Plus, RefreshCw, Trash2 } from "lucide-react";
import { BRAIN_STATES, usePulseState } from "@/hooks/usePulseState";
import { useCopilotProfile } from "@/hooks/useCopilotProfile";
import { buildDayPlan, nextDayKey, postponableAfterDisruption, type DayPlanTask, type PlannedTask } from "@/lib/dayPlan";
import { emitPulseChange } from "@/lib/pulseBus";
import { conflictLabel, findConflicts, rescheduleFields, type CalendarItem } from "@/lib/organisation";

type Prio = { text: string; done: boolean };
type Planner = { priorities: Prio[]; mood: string | null; intensity: number | null; meal_lunch: string; meal_dinner: string; note: string; light_day: boolean };
type Todo = DayPlanTask;
type Ev = { id: string; title: string; event_time: string | null };
type Appointment = { id: string; title: string; appointment_at: string };
type TimelineItem = { id: string; title: string; time: string | null; kind: "agenda" | "rdv" };

const EMPTY: Planner = { priorities: [{ text: "", done: false }, { text: "", done: false }, { text: "", done: false }], mood: null, intensity: null, meal_lunch: "", meal_dinner: "", note: "", light_day: false };
const MOODS = ["Épuisée", "Fatiguée", "Ça va", "Bien", "En forme"];
const HOURS = Array.from({ length: 15 }, (_, i) => i + 7);

const Card = ({ title, tone = "card", children }: { title: string; tone?: "card" | "soft"; children: ReactNode }) => (
  <section className={`rounded-3xl border p-4 ${tone === "soft" ? "border-primary/20 bg-secondary" : "border-border/70 bg-card"}`}>
    <div className="mb-3 h-[3px] w-full rounded-full bg-primary/40" aria-hidden="true" />
    <h2 className="mb-3 text-lg font-semibold text-foreground">{title}</h2>
    {children}
  </section>
);
const Pill = ({ active, onClick, children, disabled = false }: { active?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) => (
  <button type="button" onClick={onClick} aria-pressed={active} disabled={disabled}
    className={`min-h-[44px] rounded-full border px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-secondary"}`}>
    {children}
  </button>
);

export default function DayPlanner({ userId, onChange, onEditEvent, revision = 0 }: {
  userId: string; onChange?: () => void; onEditEvent?: (id: string) => void; revision?: number;
}) {
  const [day, setDay] = useState(new Date());
  const key = format(day, "yyyy-MM-dd");
  const [p, setP] = useState<Planner>(EMPTY);
  const [searchParams] = useSearchParams();
  const focusPriority = searchParams.get("priorite") === "1";
  const priorityFocused = useRef(false);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [events, setEvents] = useState<Ev[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [newTodo, setNewTodo] = useState("");
  const [addingHour, setAddingHour] = useState<number | null>(null);
  const [evTitle, setEvTitle] = useState("");
  const [timer, setTimer] = useState<number | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [recalculating, setRecalculating] = useState(false);
  const [confirmingLighten, setConfirmingLighten] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveRef = useRef<number>();
  const pRef = useRef(p);
  const keyRef = useRef(key);
  const dirtyRef = useRef(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const { state: energy, save: saveEnergy } = usePulseState();
  const { profile, savePreferences, saving: savingPreferences } = useCopilotProfile();
  keyRef.current = key;

  const load = useCallback(async () => {
    const dayStart = new Date(`${key}T00:00:00`).toISOString();
    const dayEnd = new Date(`${key}T23:59:59`).toISOString();
    const [pl, td, ev, appts] = await Promise.all([
      supabase.from("daily_planner").select("*").eq("user_id", userId).eq("day", key).maybeSingle(),
      supabase.from("todo_items").select("id,title,done,due_date,priority").eq("user_id", userId)
        .or(`due_date.eq.${key},and(due_date.is.null,done.eq.false),and(due_date.lt.${key},done.eq.false)`)
        .order("done").order("created_at", { ascending: false }).limit(50),
      supabase.from("agenda_events").select("id,title,event_time").eq("user_id", userId).eq("event_date", key).order("event_time", { nullsFirst: true }),
      supabase.from("appointments").select("id,title,appointment_at").eq("user_id", userId).gte("appointment_at", dayStart).lte("appointment_at", dayEnd).order("appointment_at"),
    ]);
    const failure = [pl, td, ev, appts].some((r) => !!r.error);
    setLoadFailed(failure);
    if (failure) return;
    setReady(true);
    const d = pl.data as any;
    if (!dirtyRef.current) {
      const next = d ? {
        priorities: [0, 1, 2].map((i) => (d.priorities?.[i] as Prio) ?? { text: "", done: false }),
        mood: d.mood, intensity: d.intensity, meal_lunch: d.meal_lunch ?? "", meal_dinner: d.meal_dinner ?? "", note: d.note ?? "", light_day: d.light_day,
      } : EMPTY;
      pRef.current = next;
      setP(next);
    }
    setTodos((td.data as Todo[]) ?? []);
    setEvents((ev.data as Ev[]) ?? []);
    setAppointments((appts.data as Appointment[]) ?? []);
  }, [userId, key]);
  useEffect(() => { void load(); }, [load, revision]);

  const writePlanner = useCallback(async (next: Planner, plannerDay: string) => {
    setSaveStatus("saving");
    const { error } = await supabase.from("daily_planner").upsert(
      { user_id: userId, day: plannerDay, ...next, priorities: next.priorities as any, updated_at: new Date().toISOString() },
      { onConflict: "user_id,day" },
    );
    setSaveStatus(error ? "error" : "saved");
    if (error) toast.error("Je n'ai pas pu enregistrer. Réessaie dans un instant.");
    return !error;
  }, [userId]);

  const flushPlanner = useCallback(async () => {
    window.clearTimeout(saveRef.current);
    if (!dirtyRef.current) return;
    const snapshot = pRef.current;
    const saved = await writePlanner(snapshot, keyRef.current);
    if (saved && pRef.current === snapshot) dirtyRef.current = false;
  }, [writePlanner]);

  const persist = (next: Planner, delay = 600) => {
    if (!ready || loadFailed) return;
    pRef.current = next;
    setP(next);
    dirtyRef.current = true;
    setSaveStatus("saving");
    window.clearTimeout(saveRef.current);
    saveRef.current = window.setTimeout(() => { void flushPlanner(); }, delay);
  };

  useEffect(() => () => {
    window.clearTimeout(saveRef.current);
    if (dirtyRef.current) void writePlanner(pRef.current, keyRef.current);
  }, [writePlanner]);

  const goToDay = async (next: Date) => {
    setConfirmingLighten(false);
    await flushPlanner();
    if (dirtyRef.current) return;
    setReady(false);
    setDay(next);
  };

  useEffect(() => {
    if (timer === null) return;
    if (timer <= 0) { toast.success("Bravo, tu l'as fait. Tu peux t'arrêter là. ❤️"); setTimer(null); return; }
    const t = window.setTimeout(() => setTimer(timer - 1), 1000);
    return () => window.clearTimeout(t);
  }, [timer]);

  const signalChange = () => {
    emitPulseChange();
    onChange?.();
  };

  const addTodo = async () => {
    if (!newTodo.trim()) return;
    const { error } = await supabase.from("todo_items").insert({ user_id: userId, title: newTodo.trim(), due_date: key, priority: "normal" });
    if (error) return toast.error("Je n'ai pas pu ajouter la tâche.");
    setNewTodo("");
    await load();
    signalChange();
  };
  const toggleTodo = async (t: Todo) => {
    const { error } = await supabase.from("todo_items").update({ done: !t.done }).eq("id", t.id);
    if (error) return toast.error("Je n'ai pas pu modifier cette tâche.");
    await load();
    signalChange();
  };
  const moveTodo = async (t: Todo, dueDate: string, announce = true) => {
    if (!dueDate || movingId) return;
    setMovingId(t.id);
    const { error } = await supabase.from("todo_items").update(rescheduleFields(dueDate)).eq("id", t.id);
    setMovingId(null);
    if (error) return toast.error("Je n'ai pas pu déplacer cette tâche. Elle est restée à sa date.");
    await load();
    signalChange();
    if (announce) toast.success("C'est reporté. Rien n'est perdu.");
  };
  const addEvent = async () => {
    if (!evTitle.trim() || addingHour === null) return;
    const { error } = await supabase.from("agenda_events").insert({ user_id: userId, title: evTitle.trim(), event_date: key, event_time: `${String(addingHour).padStart(2, "0")}:00`, category: "perso" });
    if (error) return toast.error("Je n'ai pas pu ajouter ce moment.");
    setEvTitle(""); setAddingHour(null);
    await load();
    signalChange();
  };
  const removeEvent = async (id: string) => {
    const { error } = await supabase.from("agenda_events").delete().eq("id", id);
    if (error) return toast.error("Je n'ai pas pu supprimer ce moment.");
    await load();
    signalChange();
  };

  const updateAvailableMinutes = async (availableMinutes: number | null) => {
    try {
      await savePreferences({ ...profile.preferences, availableMinutes });
    } catch {
      toast.error("Ton temps disponible n'a pas pu être enregistré.");
    }
  };

  const recalculateAfterDisruption = async () => {
    const flexible = postponableAfterDisruption(todos, key);
    if (!flexible.length || recalculating) return;
    setConfirmingLighten(false);
    setRecalculating(true);
    const tomorrow = nextDayKey(key);
    const results = await Promise.all(flexible.map((task) =>
      supabase.from("todo_items").update(rescheduleFields(tomorrow)).eq("id", task.id)
    ));
    const failed = results.filter((result) => result.error).length;
    await load();
    signalChange();
    setRecalculating(false);
    if (failed) {
      toast.error(`${failed} tâche${failed > 1 ? "s n'ont" : " n'a"} pas pu être reportée${failed > 1 ? "s" : ""}. Tu peux réessayer.`);
    } else {
      toast.success("Journée allégée : l'urgent reste, le reste est au lendemain.");
    }
  };

  const dayLabel = isToday(day) ? "Aujourd'hui" : isTomorrow(day) ? "Demain" : isYesterday(day) ? "Hier" : format(day, "EEEE", { locale: fr });
  const prios = p.light_day ? p.priorities.slice(0, 1) : p.priorities;
  const pendingPriorities = prios.filter((priority) => priority.text.trim() && !priority.done).length;
  const timeline: TimelineItem[] = [
    ...events.map((event) => ({ id: `e${event.id}`, title: event.title, time: event.event_time?.slice(0, 5) ?? null, kind: "agenda" as const })),
    ...appointments.map((appointment) => ({
      id: `a${appointment.id}`,
      title: appointment.title,
      time: new Date(appointment.appointment_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
      kind: "rdv" as const,
    })),
  ].sort((a, b) => (a.time ?? "99:99").localeCompare(b.time ?? "99:99"));
  const plan = buildDayPlan(todos, {
    day: key,
    energy,
    availableMinutes: profile.preferences.availableMinutes,
    lightDay: p.light_day,
    pendingPriorities,
    fixedCommitments: timeline.length,
  });
  const flexibleCount = postponableAfterDisruption(todos, key).length;
  const asCalendar: CalendarItem[] = timeline.map((item) => ({
    key: item.id, id: item.id.slice(1), kind: item.kind, date: key, time: item.time, title: item.title,
    location: null, category: "autre", profileId: null,
  }));
  const conflicts = findConflicts(asCalendar);
  const clashes = asCalendar.filter((item) => conflicts.get(item.key)?.level === "same");
  const noTime = timeline.filter((item) => !item.time);
  const outsideHours = timeline.filter((item) => item.time && !HOURS.includes(Number(item.time.slice(0, 2))));

  const taskRow = (task: PlannedTask) => (
    <li key={task.id} className="rounded-2xl border border-border/60 bg-background/60 p-3">
      <div className="flex items-start gap-3">
        <Checkbox checked={task.done} onCheckedChange={() => void toggleTodo(task)} aria-label={task.title} className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className={`text-[15px] leading-snug ${task.done ? "text-muted-foreground line-through" : "text-foreground"}`}>{task.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {!task.done && <span>≈ {task.minutes} min</span>}
            {task.urgent && <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary-dark">Urgent</span>}
          </div>
        </div>
      </div>
      {!task.done && (
        <div className="mt-2 flex flex-wrap items-center gap-2 pl-8">
          <button type="button" disabled={movingId === task.id} onClick={() => void moveTodo(task, nextDayKey(key))}
            className="min-h-[40px] rounded-full border border-border px-3 text-xs font-semibold text-foreground disabled:opacity-50">
            {movingId === task.id ? "Report…" : "Reporter"}
          </button>
          <input type="date" value={task.due_date ?? ""} disabled={movingId === task.id}
            onChange={(event) => void moveTodo(task, event.target.value)} aria-label={`Déplacer ${task.title}`}
            className="min-h-[40px] min-w-0 flex-1 rounded-full border border-border bg-background px-3 text-xs text-foreground" />
        </div>
      )}
    </li>
  );

  if (loadFailed) return <LoadError what="ta journée" onRetry={() => void load()} />;
  if (!ready) return <p role="status" className="py-8 text-sm text-muted-foreground">Je retrouve ta journée…</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold first-letter:uppercase text-foreground">{format(day, "EEEE d MMMM yyyy", { locale: fr })}</h2>
          <p className="text-sm text-muted-foreground">{dayLabel}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Pill onClick={() => void goToDay(addDays(day, -1))}><ChevronLeft className="-ml-1 inline h-4 w-4" />Veille</Pill>
          <Pill onClick={() => void goToDay(addDays(day, 1))}>Lendemain<ChevronRight className="-mr-1 inline h-4 w-4" /></Pill>
          <Pill active={p.light_day} onClick={() => persist({ ...p, light_day: !p.light_day }, 0)}>Journée légère</Pill>
        </div>
      </div>
      {!isToday(day) && <button className="min-h-[44px] text-sm font-medium text-primary underline" onClick={() => void goToDay(new Date())}>Revenir à aujourd'hui</button>}
      {p.light_day && <p className="rounded-2xl bg-secondary px-4 py-3 text-sm text-foreground">Journée légère : une seule priorité et peu de tâches. Le reste peut attendre. ❤️</p>}

      <Card title="Une journée à ta mesure" tone="soft">
        <p className="text-sm text-muted-foreground">Nanãh garde les rendez-vous et l'urgent visibles, puis adapte le nombre de tâches proposées.</p>
        <fieldset disabled={savingPreferences} className="mt-4">
          <legend className="text-xs font-semibold text-foreground">Mon énergie</legend>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {BRAIN_STATES.map((state) => (
              <button key={state.id} type="button" aria-pressed={energy === state.id} onClick={() => void saveEnergy(state.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-1 text-[11px] font-semibold ${energy === state.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"}`}>
                <span aria-hidden="true">{state.dot}</span>{state.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset disabled={savingPreferences} className="mt-4">
          <legend className="text-xs font-semibold text-foreground">Mon temps pour les tâches</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[5, 10, 20, 30, 60].map((minutes) => (
              <button key={minutes} type="button" aria-pressed={profile.preferences.availableMinutes === minutes} onClick={() => void updateAvailableMinutes(minutes)}
                className={`min-h-[44px] rounded-full border px-3 text-xs font-semibold ${profile.preferences.availableMinutes === minutes ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"}`}>
                {minutes} min
              </button>
            ))}
            <button type="button" aria-pressed={profile.preferences.availableMinutes === null} onClick={() => void updateAvailableMinutes(null)}
              className={`min-h-[44px] rounded-full border px-3 text-xs font-semibold ${profile.preferences.availableMinutes === null ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"}`}>
              Sans limite
            </button>
          </div>
        </fieldset>
        <div className="mt-4 rounded-2xl bg-background/70 p-3">
          <p className="text-sm text-foreground">
            {plan.visible.length} tâche{plan.visible.length > 1 ? "s" : ""} proposée{plan.visible.length > 1 ? "s" : ""}
            {plan.plannedMinutes > 0 ? ` · environ ${plan.plannedMinutes} min` : ""}
            {plan.later.length > 0 ? ` · ${plan.later.length} gardée${plan.later.length > 1 ? "s" : ""} pour plus tard` : ""}
          </p>
          {confirmingLighten ? (
            <div role="group" aria-label="Confirmer le report" className="mt-3 rounded-2xl border border-primary/40 bg-card p-3">
              <p className="text-sm font-semibold text-foreground">
                Reporter {flexibleCount} tâche{flexibleCount > 1 ? "s" : ""} au lendemain ?
              </p>
              <ul className="mt-2 list-disc pl-5 text-sm text-foreground">
                {postponableAfterDisruption(todos, key).map((task) => <li key={task.id} className="break-words">{task.title}</li>)}
              </ul>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => void recalculateAfterDisruption()} className="min-h-[44px] flex-1 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Confirmer</button>
                <button type="button" onClick={() => setConfirmingLighten(false)} className="min-h-[44px] rounded-full border border-border px-4 text-sm font-semibold text-foreground">Annuler</button>
              </div>
            </div>
          ) : (
            <button type="button" disabled={!flexibleCount || recalculating} onClick={() => setConfirmingLighten(true)}
              className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-primary/40 bg-card px-4 text-sm font-semibold text-foreground disabled:opacity-50">
              <RefreshCw className={`h-4 w-4 ${recalculating ? "animate-spin" : ""}`} />
              {recalculating ? "Recalcul…" : "Alléger après un imprévu"}
            </button>
          )}
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Les tâches souples passent au lendemain, après ta confirmation. Les rendez-vous et l'urgent ne bougent pas.</p>
        </div>
        <p role="status" className="mt-3 min-h-4 text-xs text-muted-foreground">
          {saveStatus === "error" && <button type="button" onClick={() => void flushPlanner()} className="mr-2 min-h-11 font-semibold underline">Réessayer l’enregistrement</button>}
          {saveStatus === "saving" || savingPreferences ? "Enregistrement…" : saveStatus === "error" ? "Modification non enregistrée" : saveStatus === "saved" ? "Modifications enregistrées" : ""}
        </p>
      </Card>

      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <Card title={p.light_day ? "Ma priorité" : "Mes trois priorités"}>
            <div className="divide-y divide-border">
              {prios.map((pr, i) => (
                <label key={i} className="flex min-h-[48px] items-center gap-3 py-2">
                  <Checkbox checked={pr.done} onCheckedChange={() => { const a = [...p.priorities]; a[i] = { ...pr, done: !pr.done }; persist({ ...p, priorities: a }, 0); }} aria-label={`Priorité ${i + 1} faite`} />
                  <input value={pr.text} placeholder={`Priorité ${i + 1}`} aria-label={`Priorité ${i + 1}`}
                    ref={(el) => { if (el && focusPriority && !priorityFocused.current && i === Math.max(0, prios.findIndex((x) => !x.text.trim()))) { priorityFocused.current = true; requestAnimationFrame(() => { el.scrollIntoView({ block: "center" }); el.focus(); }); } }}
                    onChange={(e) => { const a = [...p.priorities]; a[i] = { ...pr, text: e.target.value }; persist({ ...p, priorities: a }); }}
                    onBlur={() => { emitPulseChange(); }}
                    className={`min-w-0 w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground ${pr.done ? "text-muted-foreground line-through" : "text-foreground"}`} />
                </label>
              ))}
            </div>
          </Card>

          <Card title="À faire">
            <p className="mb-3 text-sm text-muted-foreground">L'urgent passe d'abord, sans remplir ta journée à ta place.</p>
            {plan.visible.length > 0 ? (
              <ul className="mb-3 space-y-2">{plan.visible.map(taskRow)}</ul>
            ) : (
              <p className="mb-3 rounded-2xl bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">Aucune tâche à caser dans ce créneau. Tout reste gardé pour plus tard.</p>
            )}
            {plan.later.length > 0 && (
              <details className="mb-3 rounded-2xl bg-secondary/30 px-3 py-2">
                <summary className="min-h-[40px] cursor-pointer py-2 text-sm font-semibold text-primary-dark">Voir les {plan.later.length} tâches gardées pour plus tard</summary>
                <ul className="space-y-2 pt-2">{plan.later.map(taskRow)}</ul>
              </details>
            )}
            {todos.some((todo) => todo.done) && (
              <details className="mb-3 px-1">
                <summary className="min-h-[40px] cursor-pointer py-2 text-xs font-semibold text-muted-foreground">Voir ce qui est fait</summary>
                <ul className="space-y-2 pt-2">{todos.filter((todo) => todo.done).map((todo) => taskRow({ ...todo, minutes: 0, urgent: false }))}</ul>
              </details>
            )}
            <div className="flex gap-2 rounded-xl border border-dashed border-primary/40 p-1.5">
              <input value={newTodo} onChange={(e) => setNewTodo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void addTodo()}
                placeholder="Ajouter une tâche" className="min-w-0 flex-1 bg-transparent px-2 text-[15px] outline-none placeholder:text-muted-foreground" />
              <button onClick={() => void addTodo()} aria-label="Ajouter la tâche" className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Plus className="h-4 w-4" /></button>
            </div>
          </Card>

          {!p.light_day && (
            <Card title="Me lancer">
              <p className="mb-3 text-sm text-muted-foreground">Choisis une petite durée et commence. Tu as le droit de t'arrêter après.</p>
              {timer !== null ? (
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-bold tabular-nums text-foreground">{Math.floor(timer / 60)}:{String(timer % 60).padStart(2, "0")}</span>
                  <Pill onClick={() => setTimer(null)}>J'arrête</Pill>
                </div>
              ) : (
                <div className="flex gap-2">{[5, 10, 15].map((m) => <Pill key={m} onClick={() => setTimer(m * 60)}>{m} min</Pill>)}</div>
              )}
            </Card>
          )}

          <Card title="Mes routines">
            <p className="mb-3 text-sm text-muted-foreground">Tes petites habitudes du jour se cochent ici.</p>
            <Link to="/moi/habitudes" className="inline-flex min-h-[44px] items-center rounded-full bg-secondary px-4 py-2 text-sm font-semibold text-foreground">Ouvrir mes routines</Link>
          </Card>

          <Card title="Repas">
            {([["meal_lunch", "Midi", "Ce qu'on mange à midi"], ["meal_dinner", "Soir", "Ce qu'on mange ce soir"]] as const).map(([k, l, ph]) => (
              <div key={k} className="mb-2">
                <p className="text-xs font-semibold text-foreground">{l}</p>
                <input value={p[k]} placeholder={ph} onChange={(e) => persist({ ...p, [k]: e.target.value })}
                  className="min-h-[44px] w-full border-b border-border bg-transparent py-2 text-[15px] outline-none placeholder:text-muted-foreground" />
              </div>
            ))}
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Mon humeur">
            <div className="flex flex-wrap gap-2">{MOODS.map((m) => <Pill key={m} active={p.mood === m} onClick={() => persist({ ...p, mood: p.mood === m ? null : m }, 0)}>{m}</Pill>)}</div>
            <p className="mb-2 mt-4 text-xs font-semibold text-foreground">Intensité de ce que je ressens</p>
            <div className="flex gap-2">{[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => persist({ ...p, intensity: p.intensity === n ? null : n }, 0)} aria-pressed={p.intensity === n}
                className={`h-11 w-11 rounded-full border text-sm font-semibold ${p.intensity === n ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"}`}>{n}</button>
            ))}</div>
            <p className="mt-2 text-xs text-muted-foreground">1 : à peine. 5 : ça prend toute la place.</p>
          </Card>

          <Card title="Une note pour moi" tone="soft">
            <textarea value={p.note} onChange={(e) => persist({ ...p, note: e.target.value })} rows={4} placeholder="Ce que je veux garder de cette journée"
              className="w-full rounded-xl border border-border bg-background p-3 text-[15px] outline-none placeholder:text-muted-foreground" />
          </Card>

          <Card title="Ma journée">
            {clashes.length > 0 && (
              <div role="alert" className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {clashes.map((item) => <p key={item.key}>{item.time} · {item.title} : {conflictLabel(conflicts.get(item.key)!)}</p>)}
              </div>
            )}
            {[...noTime, ...outsideHours].map((item) => (
              <button key={item.id} type="button" disabled={item.kind !== "agenda" || !onEditEvent} onClick={() => onEditEvent?.(item.id.slice(1))}
                className="mb-2 block w-full rounded-lg bg-secondary px-3 py-2 text-left text-sm">
                {item.time ? `${item.time} · ` : ""}{item.title}{!item.time && <span className="text-muted-foreground"> · toute la journée</span>}
              </button>
            ))}
            {timeline.length === 0 && (
              <p className="mb-3 flex items-center gap-2 rounded-xl bg-secondary/40 px-3 py-3 text-sm text-muted-foreground"><CalendarClock className="h-4 w-4" />Aucun rendez-vous prévu.</p>
            )}
            <div>
              {HOURS.map((h) => {
                const here = timeline.filter((item) => item.time && Number(item.time.slice(0, 2)) === h);
                return (
                  <div key={h} className="flex min-h-[44px] items-start gap-3 border-b border-border/70 py-1.5">
                    <span className="w-9 pt-1.5 text-sm font-semibold text-foreground">{h}h</span>
                    <div className="flex-1 space-y-1">
                      {here.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-secondary px-3 py-2 text-sm text-foreground">
                          {item.kind === "agenda" && onEditEvent ? (
                            <button type="button" onClick={() => onEditEvent(item.id.slice(1))} aria-label={`Modifier ${item.title}`} className="min-w-0 flex-1 break-words text-left">{item.time} · {item.title}</button>
                          ) : (
                            <span className="min-w-0 flex-1 break-words">{item.time} · {item.title}{item.kind === "rdv" ? " · rendez-vous" : ""}</span>
                          )}
                          {item.kind === "agenda" && <button onClick={() => void removeEvent(item.id.slice(1))} aria-label={`Supprimer ${item.title}`} className="flex h-8 w-8 shrink-0 items-center justify-center"><Trash2 className="h-3.5 w-3.5 text-muted-foreground" /></button>}
                        </div>
                      ))}
                      {addingHour === h ? (
                        <div className="flex gap-2">
                          <input autoFocus value={evTitle} onChange={(e) => setEvTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void addEvent()}
                            placeholder="Qu'est-ce qui se passe ?" className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2 py-1.5 text-sm outline-none" />
                          <button onClick={() => void addEvent()} className="min-h-[44px] rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground">OK</button>
                        </div>
                      ) : here.length === 0 && (
                        <button onClick={() => { setAddingHour(h); setEvTitle(""); }} className="min-h-[40px] w-full text-left text-sm text-muted-foreground/60 hover:text-muted-foreground" aria-label={`Ajouter quelque chose à ${h}h`}>+ Ajouter</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
