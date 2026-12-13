import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { ArrowLeft, Check, ChevronRight, Loader2, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { emitPulseChange } from "@/lib/pulseBus";
import { bucketOf } from "@/lib/pulseDurations";
import { nextDayKey } from "@/lib/dayPlan";
import { isOverloadedReview, readPreviousDayReview } from "@/lib/dayReview";

const MOODS = ["Épuisée", "Fatiguée", "Ça va", "Bien", "En forme"];
type ReviewForm = { mood: string | null; intensity: number | null; note: string; energyDrain: string; tomorrow: string };
type Task = { id: string; title: string; done: boolean; due_date: string | null };
const EMPTY: ReviewForm = { mood: null, intensity: null, note: "", energyDrain: "", tomorrow: "" };

export default function BilanJournee() {
  const { user } = useAuth();
  const uid = user?.id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const day = format(new Date(), "yyyy-MM-dd");
  const tomorrow = nextDayKey(day);
  const queryKey = ["day-review", uid, day] as const;
  const [form, setForm] = useState<ReviewForm>(EMPTY);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const formRef = useRef(form);
  const dirty = useRef(false);
  const timer = useRef<number>();
  const tasksRef = useRef<Task[]>([]);
  formRef.current = form;

  const query = useQuery({
    queryKey,
    enabled: !!uid,
    queryFn: async () => {
      const [planner, tasks, history] = await Promise.all([
        supabase.from("daily_planner").select("*").eq("user_id", uid!).eq("day", day).maybeSingle(),
        supabase.from("todo_items").select("id,title,done,due_date").eq("user_id", uid!)
          .or(`due_date.eq.${day},and(due_date.lt.${day},done.eq.false)`).order("done").order("due_date").limit(40),
        supabase.from("daily_planner").select("day,mood,intensity,note,review_energy_drain,review_tomorrow,review_saved_at,review_unfinished_count")
          .eq("user_id", uid!).not("review_saved_at", "is", null).order("day", { ascending: false }).limit(8),
      ]);
      if (planner.error) throw planner.error;
      if (tasks.error) throw tasks.error;
      if (history.error) throw history.error;
      return { planner: planner.data, tasks: (tasks.data ?? []) as Task[], history: history.data ?? [] };
    },
  });

  useEffect(() => {
    if (!query.data || dirty.current) return;
    const p = query.data.planner;
    setForm({
      mood: p?.mood ?? null,
      intensity: p?.intensity ?? null,
      note: p?.note ?? "",
      energyDrain: p?.review_energy_drain ?? "",
      tomorrow: p?.review_tomorrow ?? "",
    });
    tasksRef.current = query.data.tasks;
    setReady(true);
  }, [query.data]);

  const saveNow = useCallback(async (unfinishedOverride?: number) => {
    if (!uid) return;
    window.clearTimeout(timer.current);
    const current = formRef.current;
    const base = queryClient.getQueryData<NonNullable<typeof query.data>>(queryKey)?.planner;
    setStatus("saving");
    const { error } = await supabase.from("daily_planner").upsert({
      user_id: uid,
      day,
      priorities: base?.priorities ?? [],
      light_day: base?.light_day ?? false,
      meal_lunch: base?.meal_lunch ?? null,
      meal_dinner: base?.meal_dinner ?? null,
      mood: current.mood,
      intensity: current.intensity,
      note: current.note || null,
      review_energy_drain: current.energyDrain || null,
      review_tomorrow: current.tomorrow || null,
      review_saved_at: new Date().toISOString(),
      review_unfinished_count: unfinishedOverride ?? tasksRef.current.filter((task) => !task.done).length,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,day" });
    if (error) {
      dirty.current = true;
      setStatus("error");
      throw error;
    }
    dirty.current = false;
    setStatus("saved");
  }, [day, queryClient, queryKey, uid]);

  const update = (patch: Partial<ReviewForm>) => {
    dirty.current = true;
    setStatus("saving");
    setForm((previous) => ({ ...previous, ...patch }));
  };

  useEffect(() => {
    if (!ready || !dirty.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void saveNow().catch(() => undefined); }, 500);
    return () => window.clearTimeout(timer.current);
  }, [form, ready, saveNow]);

  const taskMutation = useMutation({
    mutationFn: async ({ task, action }: { task: Task; action: "done" | "postpone" }) => {
      const { error } = action === "done"
        ? await supabase.from("todo_items").update({ done: !task.done }).eq("id", task.id)
        : await supabase.from("todo_items").update({ due_date: tomorrow }).eq("id", task.id);
      if (error) throw error;
      if (action === "postpone") {
        await supabase.from("pulse_action_skips").insert({
          user_id: uid!, action_key: `t${task.id}`, source: "tache", domain: null,
          length_bucket: bucketOf(task.title), brain_state: null,
        });
      }
      return { task, action };
    },
    onSuccess: async ({ task, action }) => {
      const nextCount = tasksRef.current.filter((item) => !item.done).length + (action === "postpone" ? -1 : task.done ? 1 : -1);
      dirty.current = true;
      await saveNow(Math.max(0, nextCount)).catch(() => undefined);
      emitPulseChange();
      await queryClient.invalidateQueries({ queryKey });
    },
  });

  const leave = async () => {
    if (dirty.current) await saveNow().catch(() => undefined);
    navigate("/aujourdhui");
  };

  const tasks = query.data?.tasks ?? [];
  tasksRef.current = tasks;
  const done = tasks.filter((task) => task.done);
  const unfinished = tasks.filter((task) => !task.done);
  const previous = (query.data?.history ?? []).filter((entry) => entry.day !== day);
  const currentReview = readPreviousDayReview(query.data?.planner);

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-lg px-5 pb-28 pt-7">
        <button type="button" onClick={() => void leave()} className="mb-6 flex min-h-[44px] items-center gap-2 text-sm text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Retour à aujourd’hui
        </button>
        <header>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-dark">Bilan de journée</p>
          <h1 className="mt-2 text-3xl font-semibold text-foreground">Poser cette journée, simplement.</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Quelques mots suffisent. Chaque réponse est facultative et se sauvegarde automatiquement.</p>
        </header>
        <p role="status" className="mt-4 min-h-5 text-xs text-muted-foreground">
          {status === "saving" ? "Enregistrement…" : status === "saved" ? "Bilan enregistré 💛" : status === "error" ? "Modification non enregistrée. Réessaie avant de quitter." : ""}
        </p>
        {status === "error" && <button type="button" onClick={() => void saveNow().catch(() => undefined)} className="min-h-[40px] text-xs font-semibold text-primary-dark underline">Réessayer</button>}

        {query.isPending && <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-primary" aria-label="Chargement du bilan" />}
        {query.isError && <p className="mt-8 rounded-2xl bg-secondary p-4 text-sm text-foreground">Le bilan n’a pas pu être chargé. Recharge la page pour réessayer.</p>}
        {ready && query.data && (
          <div className="mt-5 space-y-5">
            {isOverloadedReview(currentReview) && <p className="rounded-2xl bg-secondary/60 px-4 py-3 text-sm text-foreground">Cette journée semble avoir demandé beaucoup. Demain pourra être plus léger.</p>}
            <section className="rounded-[24px] border border-border/70 bg-card p-5" aria-labelledby="review-done">
              <h2 id="review-done" className="text-base font-semibold text-foreground">Ce que j’ai réussi</h2>
              {done.length ? <ul className="mt-3 space-y-2">{done.map((task) => <li key={task.id} className="flex items-center gap-2 text-sm text-foreground"><Check className="h-4 w-4 shrink-0 text-primary-dark" />{task.title}</li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">Les tâches cochées aujourd’hui apparaîtront ici. Une journée sans case cochée compte aussi.</p>}
              <label className="mt-4 block text-xs font-semibold text-foreground" htmlFor="review-note">Un moment à garder <span className="font-normal text-muted-foreground">(facultatif)</span></label>
              <textarea id="review-note" value={form.note} onChange={(event) => update({ note: event.target.value })} rows={2} placeholder="Une réussite, même toute petite…" className="mt-2 w-full rounded-2xl border border-border bg-background p-3 text-base outline-none focus:border-primary" />
            </section>

            <section className="rounded-[24px] border border-border/70 bg-card p-5" aria-labelledby="review-unfinished">
              <h2 id="review-unfinished" className="text-base font-semibold text-foreground">Ce que je n’ai pas pu faire</h2>
              {unfinished.length ? <ul className="mt-3 space-y-3">{unfinished.map((task) => (
                <li key={task.id} className="rounded-2xl bg-secondary/35 p-3">
                  <p className="text-sm text-foreground">{task.title}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" disabled={taskMutation.isPending} onClick={() => taskMutation.mutate({ task, action: "done" })} className="min-h-[40px] rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground">Marquer comme fait</button>
                    <button type="button" disabled={taskMutation.isPending} onClick={() => taskMutation.mutate({ task, action: "postpone" })} className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground"><RotateCcw className="h-3.5 w-3.5" />Reporter à demain</button>
                  </div>
                </li>
              ))}</ul> : <p className="mt-2 text-sm text-muted-foreground">Rien à reprendre ici. Tu peux souffler.</p>}
            </section>

            <section className="rounded-[24px] border border-border/70 bg-card p-5" aria-labelledby="review-mood">
              <h2 id="review-mood" className="text-base font-semibold text-foreground">Comment je me sens</h2>
              <div className="mt-3 flex flex-wrap gap-2">{MOODS.map((mood) => <button key={mood} type="button" aria-pressed={form.mood === mood} onClick={() => update({ mood: form.mood === mood ? null : mood })} className={`min-h-[44px] rounded-full border px-4 text-sm font-medium ${form.mood === mood ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground"}`}>{mood}</button>)}</div>
              <p className="mt-4 text-xs font-semibold text-foreground">Intensité <span className="font-normal text-muted-foreground">(facultatif, de 1 à 5)</span></p>
              <div className="mt-2 flex gap-2">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-label={`Intensité ${value}`} aria-pressed={form.intensity === value} onClick={() => update({ intensity: form.intensity === value ? null : value })} className={`h-11 w-11 rounded-full border text-sm font-semibold ${form.intensity === value ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground"}`}>{value}</button>)}</div>
            </section>

            <section className="rounded-[24px] border border-border/70 bg-card p-5">
              <label htmlFor="review-energy" className="text-base font-semibold text-foreground">Ce qui m’a demandé le plus d’énergie</label>
              <textarea id="review-energy" value={form.energyDrain} onChange={(event) => update({ energyDrain: event.target.value })} rows={2} placeholder="Un mot ou quelques lignes, seulement si tu en as envie…" className="mt-3 w-full rounded-2xl border border-border bg-background p-3 text-base outline-none focus:border-primary" />
              <label htmlFor="review-tomorrow" className="mt-5 block text-base font-semibold text-foreground">Ce que je souhaite changer demain</label>
              <textarea id="review-tomorrow" value={form.tomorrow} onChange={(event) => update({ tomorrow: event.target.value })} rows={2} placeholder="Reporter, alléger, faire autrement…" className="mt-3 w-full rounded-2xl border border-border bg-background p-3 text-base outline-none focus:border-primary" />
            </section>

            <details className="rounded-[24px] border border-border/70 bg-card p-5">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between text-sm font-semibold text-foreground">Mes bilans précédents <ChevronRight className="h-4 w-4" /></summary>
              {previous.length ? <div className="mt-3 space-y-3">{previous.map((entry) => (
                <article key={entry.day} className="rounded-2xl bg-secondary/35 p-4">
                  <h3 className="text-sm font-semibold capitalize text-foreground">{format(new Date(`${entry.day}T12:00:00`), "EEEE d MMMM", { locale: fr })}</h3>
                  {entry.mood && <p className="mt-2 text-xs text-muted-foreground">Ressenti déclaré : {entry.mood}{entry.intensity ? ` · intensité ${entry.intensity}/5` : ""}</p>}
                  {entry.note && <p className="mt-2 text-sm text-foreground">À garder : {entry.note}</p>}
                  {entry.review_energy_drain && <p className="mt-2 text-sm text-foreground">Énergie : {entry.review_energy_drain}</p>}
                  {entry.review_tomorrow && <p className="mt-2 text-sm text-foreground">Pour demain : {entry.review_tomorrow}</p>}
                </article>
              ))}</div> : <p className="mt-3 text-sm text-muted-foreground">Aucun bilan précédent. Celui-ci apparaîtra ici une fois enregistré.</p>}
            </details>
          </div>
        )}
      </div>
    </main>
  );
}
