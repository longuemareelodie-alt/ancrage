import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { entriesForMonth } from "@/lib/budgetMonth";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { format, startOfDay, addDays } from "date-fns";
import { readDayPriorities } from "@/lib/copilotProfile";
import { isHighPriority, selectTodayPriorities } from "@/lib/dayPlan";
import { onPulseChange } from "@/lib/pulseBus";

export type FeedItem = {
  id: string;
  kind: "rdv" | "medicament" | "tache" | "facture" | "routine" | "document";
  label: string;
  detail?: string;
  time?: string;
  to: string;
  urgent?: boolean;
  priority?: boolean;
};

export type KidItem = {
  id: string;
  name: string;
  action: string;
  to: string;
};

export type TodaySnapshot = {
  loading: boolean;
  firstName: string;
  streak: number;
  lastEmotion: string | null;
  checkedInToday: boolean;
  /** Score de calme 0–100, calculé sur les derniers check-ins. */
  calmScore: number | null;
  /** Écart en points avec la veille (null si pas de repère). */
  calmDelta: number | null;
  /** Échéances du jour, triées par heure puis par urgence. Max 3. */
  now: FeedItem[];
  /** Tâches non faites dues aujourd'hui ou avant ; null tant que la lecture n'a pas réussi. */
  todoCount: number | null;
  /** Enfants ayant une action aujourd'hui — jamais toute la famille. */
  kids: KidItem[];
  weekDays: number;
  budgetLeftCents: number | null;
  summary?: { commitments: number; tasksDone: number; habitsDone: number; habits: number; goals: number; priorities: ReturnType<typeof readDayPriorities> };
  summaryLoading?: boolean;
  summaryError?: boolean;
  prioritiesError?: boolean;
  reload: () => void;
};

const HHMM = (value: string) => value.slice(0, 5);

/** Valeur de calme associée à chaque humeur (0 = tempête, 100 = sereine). */
const MOOD_SCORE: Record<string, number> = {
  submergee: 15,
  epuisee: 30,
  stable: 60,
  apaisee: 82,
  fiere: 92,
};

const scoreOf = (emotion: string, type: string | null) =>
  MOOD_SCORE[emotion] ?? (type === "positive" ? 72 : 32);

const avg = (values: number[]) =>
  values.length ? Math.round(values.reduce((s, v) => s + v, 0) / values.length) : null;

/**
 * Moteur de priorité du cockpit « Aujourd'hui ».
 *
 * Règle produit : on ne montre jamais tout ce qu'on sait, seulement ce qui a
 * une échéance aujourd'hui, ce qui est en retard, ou ce qui est en cours.
 * Un cockpit qui affiche tout n'est plus un cockpit.
 */
export function useTodayFeed(): TodaySnapshot {
  const { user } = useAuth();
  const uid = user?.id;
  const day = format(new Date(), "yyyy-MM-dd");
  const [tick, setTick] = useState(0);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => onPulseChange(reload), [reload]);
  const summary = useQuery({
    queryKey: ["today-summary", uid, day, tick],
    enabled: !!uid,
    retry: false,
    queryFn: async () => {
      const start = startOfDay(new Date()).toISOString();
      const end = addDays(startOfDay(new Date()), 1).toISOString();
      const [appts, events, tasks, habitsDone, habits, goals, planner] = await Promise.all([
        supabase.from("appointments").select("id", { count: "exact", head: true }).eq("user_id", uid!).gte("appointment_at", start).lt("appointment_at", end),
        supabase.from("agenda_events").select("id", { count: "exact", head: true }).eq("user_id", uid!).eq("event_date", day),
        supabase.from("todo_items").select("id", { count: "exact", head: true }).eq("user_id", uid!).eq("done", true).eq("due_date", day),
        supabase.from("habit_checks").select("id", { count: "exact", head: true }).eq("user_id", uid!).eq("day", day),
        supabase.from("habits").select("id", { count: "exact", head: true }).eq("user_id", uid!).eq("archived", false),
        supabase.from("personal_goals").select("id", { count: "exact", head: true }).eq("user_id", uid!).eq("done", false),
        supabase.from("daily_planner").select("priorities").eq("user_id", uid!).eq("day", day).maybeSingle(),
      ]);
      for (const result of [appts, events, tasks, habitsDone, habits, goals, planner]) {
        if (result.error) throw result.error;
      }
      if ([appts, events, tasks, habitsDone, habits, goals].some((result) => result.count === null)) throw new Error("Missing daily count");
      return { commitments: appts.count! + events.count!, tasksDone: tasks.count!, habitsDone: habitsDone.count!, habits: habits.count!, goals: goals.count!, priorities: readDayPriorities(planner.data?.priorities) };
    },
  });
  const [snap, setSnap] = useState<Omit<TodaySnapshot, "reload">>({
    loading: true,
    firstName: "",
    streak: 0,
    lastEmotion: null,
    checkedInToday: false,
    calmScore: null,
    calmDelta: null,
    now: [],
    todoCount: null,
    kids: [],
    weekDays: 0,
    budgetLeftCents: null,
  });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!cancelled) setSnap((s) => ({ ...s, loading: true }));
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid || uid !== user?.id) {
        if (!cancelled) setSnap((s) => ({ ...s, loading: false }));
        return;
      }

      const today = new Date();
      const iso = format(today, "yyyy-MM-dd");
      const yIso = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      const dayStart = startOfDay(today).toISOString();
      const dayEnd = addDays(startOfDay(today), 1).toISOString();
      const weekAgo = new Date(Date.now() - 6 * 864e5).toISOString();
      const twoWeeksAgo = new Date(Date.now() - 13 * 864e5).toISOString();
      const monthStart = iso.slice(0, 8) + "01";
      const soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);

      const [
        profile,
        appts,
        events,
        meds,
        todos,
        bills,
        checkins,
        supports,
        budget,
        children,
      ] = await Promise.all([
        supabase.from("profiles").select("first_name, current_streak, last_emotion, last_checkin_date").eq("user_id", uid).maybeSingle(),
        supabase.from("appointments").select("id, title, appointment_at, location").eq("user_id", uid).gte("appointment_at", dayStart).lt("appointment_at", dayEnd).order("appointment_at"),
        supabase.from("agenda_events").select("id, title, event_time, location").eq("user_id", uid).eq("event_date", iso).order("event_time"),
        supabase.from("medications").select("id, name, dosage, schedule_times").eq("active", true),
        supabase.from("todo_items").select("id, title, due_date, priority", { count: "exact" }).eq("user_id", uid).eq("done", false).lte("due_date", iso).order("due_date").order("id"),
        supabase.from("bills").select("id, label, amount_cents, due_date").eq("is_paid", false).lte("due_date", soon).order("due_date"),
        supabase.from("emotion_checkins").select("created_at, emotion, emotion_type").eq("user_id", uid).gte("created_at", twoWeeksAgo).order("created_at", { ascending: false }),
        supabase.from("autonomy_supports").select("id, title, support_type, profile_id").order("updated_at", { ascending: false }),
        supabase.from("budget_entries").select("kind, amount_cents, month, created_at"),
        supabase.from("family_medical_profiles").select("id, first_name").order("created_at"),
      ]);

      if (cancelled) return;

      const now: FeedItem[] = [];

      (appts.data ?? []).forEach((a) =>
        now.push({
          id: "a" + a.id,
          kind: "rdv",
          label: a.title,
          detail: a.location ?? undefined,
          time: new Date(a.appointment_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
          to: "/plus/organisation",
        }),
      );

      (events.data ?? []).forEach((e) =>
        now.push({
          id: "e" + e.id,
          kind: "rdv",
          label: e.title,
          detail: e.location ?? undefined,
          time: e.event_time ? HHMM(e.event_time) : undefined,
          to: "/plus/organisation",
        }),
      );

      (meds.data ?? []).forEach((m) => {
        const times: string[] = Array.isArray(m.schedule_times) ? m.schedule_times : [];
        const next = times.find((t) => HHMM(t) >= today.toTimeString().slice(0, 5)) ?? times[0];
        if (!next) return;
        now.push({
          id: "m" + m.id,
          kind: "medicament",
          label: m.name,
          detail: m.dosage ?? undefined,
          time: HHMM(next),
          to: "/sante/medicaments",
        });
      });

      (todos.data ?? []).forEach((t) =>
        now.push({
          id: "t" + t.id,
          kind: "tache",
          label: t.title,
          to: "/plus/organisation",
          urgent: !!t.due_date && t.due_date < iso,
          priority: isHighPriority(t.priority),
        }),
      );

      (bills.data ?? []).slice(0, 2).forEach((b) =>
        now.push({
          id: "b" + b.id,
          kind: "facture",
          label: b.label,
          detail: (b.amount_cents / 100).toFixed(2) + " €",
          to: "/plus/budget",
          urgent: b.due_date < iso,
        }),
      );

      now.sort((a, b) => {
        if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
        return (a.time ?? "99:99").localeCompare(b.time ?? "99:99");
      });

      const rows = checkins.data ?? [];
      const todaysFeelings = rows.filter((r) => r.created_at >= dayStart && r.created_at < dayEnd);
      const checkedInToday = todaysFeelings.length > 0;
      const weekDays = new Set(
        rows.filter((r) => r.created_at >= weekAgo).map((r) => r.created_at.slice(0, 10)),
      ).size;

      // Score de calme : aujourd'hui si possible, sinon les derniers jours connus.
      const scoreFor = (dayIso: string) =>
        avg(
          rows
            .filter((r) => r.created_at.slice(0, 10) === dayIso)
            .map((r) => scoreOf(r.emotion, r.emotion_type)),
        );
      const todayScore = scoreFor(iso);
      const recentScore =
        todayScore ?? avg(rows.slice(0, 3).map((r) => scoreOf(r.emotion, r.emotion_type)));
      const refScore = scoreFor(yIso);
      const calmScore = recentScore;
      const calmDelta =
        todayScore !== null && refScore !== null ? todayScore - refScore : null;

      // Enfants concernés aujourd'hui : uniquement ceux qui ont un support actif.
      const kidNames = new Map((children.data ?? []).map((c) => [c.id, c.first_name]));
      const seen = new Set<string>();
      const kids: KidItem[] = [];
      (supports.data ?? []).forEach((s) => {
        if (!s.profile_id || seen.has(s.profile_id)) return;
        const name = kidNames.get(s.profile_id);
        if (!name) return;
        seen.add(s.profile_id);
        kids.push({ id: s.profile_id, name, action: s.title, to: "/autonomie/support/" + s.id });
      });

      let budgetLeftCents: number | null = null;
      const bRows = budget.data ?? [];
      if (bRows.length) {
        const inMonth = entriesForMonth(bRows, monthStart);
        const income = inMonth.filter((r) => r.kind === "income").reduce((s, r) => s + r.amount_cents, 0);
        const expense = inMonth.filter((r) => r.kind !== "income").reduce((s, r) => s + r.amount_cents, 0);
        budgetLeftCents = income - expense;
      }

      setSnap({
        loading: false,
        firstName: profile.data?.first_name ?? "",
        streak: profile.data?.current_streak ?? 0,
        lastEmotion: todaysFeelings[0]?.emotion ?? null,
        checkedInToday,
        calmScore,
        calmDelta,
        now: selectTodayPriorities(now),
        todoCount: todos.error ? null : todos.count,
        prioritiesError: !!(todos.error || appts.error || events.error || meds.error || bills.error),
        kids: kids.slice(0, 2),
        weekDays,
        budgetLeftCents,
      });
      setLoadedFor(uid);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [tick, uid, day]);

  const priorities: FeedItem[] = (summary.data?.priorities ?? []).map((item) => ({ id: `p-${day}-${item.index}`, kind: "routine", label: item.text, to: "/organisation", priority: true }));
  if (loadedFor !== uid) return { ...snap, loading: !!uid, firstName: "", now: [], kids: [], todoCount: null, checkedInToday: false, lastEmotion: null, calmScore: null, calmDelta: null, streak: 0, weekDays: 0, budgetLeftCents: null, summaryLoading: summary.isPending, summaryError: summary.isError, reload };
  return { ...snap, now: selectTodayPriorities([...snap.now, ...priorities]), summary: summary.data, summaryLoading: summary.isPending, summaryError: summary.isError, reload };
}
