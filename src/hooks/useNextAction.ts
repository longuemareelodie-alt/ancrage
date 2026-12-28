import { isSpaceActive, loadSpaces } from "@/lib/spaces";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { guessDomain, type PulseDomain } from "@/data/pulseMascots";
import type { BrainState } from "@/hooks/usePulseState";
import {
  bucketOf,
  estimateWithHabits,
  type DurationSample,
} from "@/lib/pulseDurations";
import { emitPulseChange, onPulseChange } from "@/lib/pulseBus";
import { useCopilotProfile } from "@/hooks/useCopilotProfile";
import {
  canSuggestHabits,
  readDayPriorities,
  selectCopilotActions,
} from "@/lib/copilotProfile";
import { isHighPriority, nextDayKey } from "@/lib/dayPlan";
import { rescheduleFields } from "@/lib/organisation";
import { isOverloadedReview, matchesReviewTomorrow, readPreviousDayReview } from "@/lib/dayReview";
import { heavyFeelingToday, nextGoalSteps } from "@/lib/personalContext";
import { addDays, format, parseISO, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import { listSharedFamilyProfiles, type SharedFamilyProfile } from "@/lib/familyProfiles";
import { scopeRows } from "@/lib/familyOverview";

/**
 * ⚡ Prochaine action — le cœur de PULSE.
 *
 * L'émotion notée aujourd'hui allège les suggestions ; les étapes d'objectifs
 * écrites par la personne ne sont proposées que les jours qui ont de la place.
 *
 * On ne crée AUCUNE nouvelle base de contenu : les candidats viennent des
 * tâches (`todo_items`), des rendez-vous (`appointments`, `agenda_events`)
 * et du parcours familial (vaccins à venir, rendez-vous médicaux du jour)
 * déjà présents dans Éclosia. On n'en montre qu'une à la fois.
 *
 * Deux nouveautés :
 * - la durée annoncée s'appuie sur tes habitudes réelles (voir pulseDurations) ;
 * - une action peut être rattachée à un enfant : « pour Léa ».
 */
export type NextAction = {
  id: string;
  source: "tache" | "rdv" | "famille" | "business" | "habitude" | "priorite" | "objectif";
  rowId: string;
  label: string;
  minutes: number;
  /** true si la durée vient de tes habitudes mesurées, pas d'une règle générale. */
  learned: boolean;
  domain: PulseDomain | null;
  /** Prénom du membre de la famille concerné, s'il y en a un. */
  who: string | null;
  /** Identifiant du membre concerné : sert à garder la même voix pour lui. */
  profileId: string | null;
  to: string;
  /** Peut être cochée directement (tâches uniquement). */
  completable: boolean;
  /** Pourquoi cette action remonte, affiché seulement si la personne le souhaite. */
  reason: string | null;
};

export function useNextAction(brainState: BrainState | null) {
  const { profile: copilotProfile } = useCopilotProfile();
  const [queue, setQueue] = useState<NextAction[]>([]);
  const [loading, setLoading] = useState(true);
  /** Une lecture a échoué : la suggestion peut être incomplète. */
  const [partial, setPartial] = useState(false);
  const [tick, setTick] = useState(0);
  /** Heure à laquelle chaque action a été présentée — sert à mesurer la durée réelle. */
  const shownAt = useRef<Record<string, number>>({});

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) {
        if (!cancelled) {
          setQueue([]);
          setLoading(false);
        }
        return;
      }

      const iso = format(new Date(), "yyyy-MM-dd");
      const dayEnd = new Date(iso + "T23:59:59").toISOString();
      const horizon = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      const yesterday = format(subDays(new Date(), 1), "yyyy-MM-dd");
      const skipWindow = format(subDays(new Date(), 7), "yyyy-MM-dd");

      // Les choix de l'utilisatrice d'abord : un espace masqué n'est même pas lu.
      await loadSpaces();
      const moi = isSpaceActive("moi");
      const none = Promise.resolve({ data: [] as never[] });
      // Espaces masqués : aucune suggestion familiale (ou santé), rien n'est lu pour elles.
      const famille = isSpaceActive("famille");
      const familySante = famille && isSpaceActive("sante");
      // Ce qui m'est partagé, membre par membre ; en cas d'échec, seules mes données comptent.
      const shared = famille
        ? await listSharedFamilyProfiles().catch(() => [] as SharedFamilyProfile[])
        : [];
      const owners = [uid, ...new Set(shared.map((p) => p.user_id))];
      const expiryFrom = format(subDays(new Date(), 30), "yyyy-MM-dd");

      const [todos, rawAppts, rawEvents, samples, profiles, rawVaccins, rawMedEvents, skips, relances, habits, checks, planner, review, checkins, moods, goals, rawDocs] =
        await Promise.all([
          supabase
            .from("todo_items")
            .select("id, title, due_date, priority, domain, profile_id")
            .eq("done", false)
            .order("due_date", { nullsFirst: false })
            .limit(30),
          supabase
            .from("appointments")
            .select("id, title, appointment_at, domain, profile_id, user_id")
            .in("user_id", owners)
            .gte("appointment_at", new Date().toISOString())
            .lte("appointment_at", dayEnd)
            .order("appointment_at")
            .limit(20),
          supabase
            .from("agenda_events")
            .select("id, title, event_time, domain, profile_id, user_id")
            .in("user_id", owners)
            .eq("event_date", iso)
            .order("event_time")
            .limit(20),
          supabase
            .from("pulse_action_durations")
            .select("source, domain, length_bucket, minutes")
            .order("created_at", { ascending: false })
            .limit(200),
          supabase.from("family_medical_profiles").select("id, first_name").limit(20),
          familySante ? supabase
            .from("family_vaccinations")
            .select("id, vaccine_name, next_due_date, profile_id, user_id")
            .in("user_id", owners)
            .not("next_due_date", "is", null)
            .lte("next_due_date", horizon)
            .order("next_due_date")
            .limit(10) : none,
          familySante ? supabase
            .from("family_medical_events")
            .select("id, title, event_date, profile_id, user_id")
            .in("user_id", owners)
            .eq("event_date", iso)
            .limit(10) : none,
          // « Plus tard » : ce qui a été reporté aujourd'hui ne revient pas en tête.
          supabase
            .from("pulse_action_skips")
            .select("action_key, created_at")
            .gte("created_at", skipWindow + "T00:00:00")
            .limit(200),
          // 💼 Business : les relances prévues jusqu'à aujourd'hui.
          supabase
            .from("business_contacts")
            .select("id, first_name, next_action, followup_date, kind")
            .not("followup_date", "is", null)
            .lte("followup_date", iso)
            .order("followup_date")
            .limit(10),
          moi ? supabase.from("habits").select("id, name").eq("archived", false).limit(20) : none,
          moi ? supabase.from("habit_checks").select("habit_id").eq("day", iso).limit(50) : none,
          supabase.from("daily_planner").select("priorities").eq("user_id", uid).eq("day", iso).maybeSingle(),
          supabase.from("daily_planner").select("review_saved_at, mood, intensity, review_tomorrow, review_unfinished_count")
            .eq("user_id", uid).eq("day", yesterday).not("review_saved_at", "is", null).maybeSingle(),
          moi ? supabase.from("emotion_checkins").select("emotion, created_at")
            .eq("user_id", uid).order("created_at", { ascending: false }).limit(1) : none,
          moi ? supabase.from("mood_responses").select("mood, updated_at")
            .eq("user_id", uid).order("updated_at", { ascending: false }).limit(1) : none,
          moi ? supabase.from("personal_goals").select("id, title, done, steps")
            .eq("user_id", uid).eq("done", false).order("updated_at", { ascending: false }).limit(10) : none,
          famille ? supabase.from("family_medical_documents").select("id, file_name, expiry_date, profile_id, user_id")
            .in("user_id", owners).gte("expiry_date", expiryFrom).lte("expiry_date", format(addDays(new Date(), 30), "yyyy-MM-dd"))
            .order("expiry_date").limit(5) : none,
        ]);

      if (cancelled) return;
      setPartial([todos, rawAppts, rawEvents, profiles, rawVaccins, rawMedEvents, skips, relances, habits, checks, planner, review, checkins, moods, goals, rawDocs]
        .some((r) => !!(r as { error?: unknown }).error));

      // Second filtre après les règles d'accès : mes lignes, ou celles d'un membre partagé.
      const mineOrShared = <T extends { user_id?: string; profile_id?: string | null }>(rows: T[] | null) =>
        scopeRows(rows, uid, shared);
      const appts = { data: mineOrShared(rawAppts.data) };
      const events = { data: mineOrShared(rawEvents.data) };
      const vaccins = { data: mineOrShared(rawVaccins.data) };
      const medEvents = { data: mineOrShared(rawMedEvents.data) };
      const documents = mineOrShared(rawDocs.data);
      const isForeign = (row: { user_id?: string }) => row.user_id !== uid;
      const sharedIds = new Set<string>();

      const learn = (samples.data ?? []) as DurationSample[];
      const nameOf = new Map(
        [...shared, ...(profiles.data ?? [])].map((p) => [p.id as string, (p.first_name as string) || null]),
      );
      const fiche = (profileId: string | null) => (profileId ? `/famille/${profileId}?onglet=sante` : "/famille");

      const items: (NextAction & { weight: number })[] = [];

      const push = (
        prefix: string,
        source: NextAction["source"],
        rowId: string,
        label: string,
        domain: PulseDomain | null,
        profileId: string | null,
        to: string,
        completable: boolean,
        weight: number,
      ) => {
        const est = estimateWithHabits(learn, source, domain, label);
        items.push({
          id: prefix + rowId,
          source,
          rowId,
          label,
          minutes: est.minutes,
          learned: est.learned,
          domain,
          who: profileId ? nameOf.get(profileId) ?? null : null,
          profileId,
          to,
          completable,
          reason: null,
          weight,
        });
      };

      // Un élément partagé renvoie vers la fiche du membre, jamais vers mon agenda.
      const calendar = (row: { user_id?: string; profile_id?: string | null }, id: string) => {
        if (!isForeign(row)) return "/plus/organisation";
        sharedIds.add(id);
        return fiche(row.profile_id ?? null);
      };

      (appts.data ?? []).forEach((a) =>
        push("a", "rdv", a.id, a.title, (a.domain as PulseDomain) ?? guessDomain(a.title),
          (a.profile_id as string | null) ?? null, calendar(a, "a" + a.id), false, 0),
      );

      (events.data ?? []).forEach((e) =>
        push("e", "rdv", e.id, e.title, (e.domain as PulseDomain) ?? guessDomain(e.title),
          (e.profile_id as string | null) ?? null, calendar(e, "e" + e.id), false, 0),
      );

      // 👨‍👩‍👧 Parcours familial : ce qui arrive pour un enfant compte aussi.
      (medEvents.data ?? []).forEach((m) => {
        if (isForeign(m)) sharedIds.add("m" + m.id);
        push("m", "famille", m.id, m.title, "sante", (m.profile_id as string | null) ?? null,
          fiche(m.profile_id as string | null), false, 1);
      });

      (vaccins.data ?? []).forEach((v) => {
        const late = !!v.next_due_date && (v.next_due_date as string) < iso;
        if (isForeign(v)) sharedIds.add("v" + v.id);
        push("v", "famille", v.id, `Vaccin ${v.vaccine_name} à prévoir`, "sante",
          (v.profile_id as string | null) ?? null, fiche(v.profile_id as string | null), false, late ? 1 : 3);
      });

      documents.forEach((d) => {
        const date = d.expiry_date as string;
        if (isForeign(d)) sharedIds.add("d" + d.id);
        push("d", "famille", d.id,
          `Document « ${d.file_name} » : ${date < iso ? "expiré" : "expire"} le ${format(parseISO(date), "d MMMM", { locale: fr })}`,
          null, (d.profile_id as string | null) ?? null,
          d.profile_id ? `/famille/${d.profile_id}/documents` : "/famille", false, date < iso ? 1 : 3);
      });

      const dayPriorities = readDayPriorities(planner.data?.priorities);
      dayPriorities.forEach((priority) => {
        push(
          "p",
          "priorite",
          `${iso}-${priority.index}`,
          priority.text,
          guessDomain(priority.text),
          null,
          "/plus/organisation",
          false,
          0.5,
        );
      });

      (todos.data ?? []).forEach((t) => {
        const late = !!t.due_date && t.due_date < iso;
        const dueToday = t.due_date === iso;
        push(
          "t",
          "tache",
          t.id,
          t.title,
          (t.domain as PulseDomain) ?? guessDomain(t.title),
          (t.profile_id as string | null) ?? null,
          "/plus/organisation",
          true,
          late ? 1 : dueToday && isHighPriority(t.priority) ? 1 : dueToday ? 2 : isHighPriority(t.priority) ? 3 : 4,
        );
      });

      // Business masqué : ses relances restent gardées mais ne remontent pas.
      (isSpaceActive("business") ? relances.data ?? [] : []).forEach((c) => {
        const late = (c.followup_date as string) < iso;
        push(
          "b",
          "business",
          c.id,
          c.next_action ? `${c.next_action} — ${c.first_name}` : `Relancer ${c.first_name}`,
          "argent",
          null,
          "/business/relances",
          true,
          late ? 1 : 2,
        );
      });

      // 🌿 Habitudes : seulement quand la tête et la journée ont de la place.
      // La charge du jour ne compte que mes propres rendez-vous.
      const scheduledCount = [appts.data, events.data, medEvents.data]
        .reduce((n, rows) => n + rows.filter((r) => !isForeign(r)).length, 0);
      if (canSuggestHabits(brainState, scheduledCount, dayPriorities.length)) {
        const done = new Set((checks.data ?? []).map((c) => c.habit_id as string));
        (habits.data ?? [])
          .filter((h) => !done.has(h.id))
          .forEach((h) =>
            push("h", "habitude", h.id, h.name, "moi", null, "/moi/habitudes", true, 5),
          );
      }

      const heavyFeeling = heavyFeelingToday([
        ...(checkins.data ?? []).map((c) => ({ id: c.emotion, at: c.created_at })),
        ...(moods.data ?? []).map((m) => ({ id: m.mood, at: m.updated_at })),
      ]);

      // 🎯 Une étape d'objectif qu'elle a écrite, aux mêmes conditions que les habitudes.
      if (canSuggestHabits(brainState, scheduledCount, dayPriorities.length)) {
        nextGoalSteps(goals.data ?? []).forEach((g) =>
          push("o", "objectif", g.id, `${g.step} — ${g.title}`, "moi", null, "/moi/objectifs", false, 5),
        );
      }

      // Reporté aujourd'hui → on le garde, mais en fin de file.
      const skipped = new Set((skips.data ?? [])
        .filter((s) => (s.created_at as string) >= iso + "T00:00:00")
        .map((s) => s.action_key as string));
      const skipCounts = (skips.data ?? []).reduce<Record<string, number>>((counts, skip) => {
        counts[skip.action_key] = (counts[skip.action_key] ?? 0) + 1;
        return counts;
      }, {});
      const previousReview = readPreviousDayReview(review.data);
      const overloadedYesterday = isOverloadedReview(previousReview);

      const muted = copilotProfile.preferences.muted ?? [];
      const pool = selectCopilotActions(items.filter((item) => !muted.includes(item.source)), {
        brainState, skipped, previousReview, skipCounts, heavyToday: !!heavyFeeling,
        profile: moi ? copilotProfile : { ...copilotProfile, personalGoals: [] },
        busyToday: scheduledCount >= 3,
      });
      setQueue(pool.map(({ weight: _w, ...rest }) => ({
        ...rest,
        reason: sharedIds.has(rest.id)
          ? "Partagé avec toi"
          : matchesReviewTomorrow(rest, previousReview)
          ? "En lien avec ton bilan d’hier"
          : scheduledCount >= 3 && _w > 2
            ? "Un petit pas pour une journée déjà remplie"
          : !brainState && heavyFeeling && _w > 2 && rest.minutes <= 10
            ? `Plus court : tu as noté « ${heavyFeeling} » aujourd'hui`
          : rest.source === "objectif"
            ? "Une étape de ton objectif"
          : overloadedYesterday && rest.source === "tache"
            ? "Suggestion allégée après ta journée d’hier"
            : rest.source === "priorite"
              ? "Dans tes priorités du jour"
              : rest.source === "rdv"
                ? "Déjà prévu aujourd'hui"
                : null,
      })));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [brainState, tick, copilotProfile]);

  /** On note l'heure où l'action arrive devant les yeux. */
  const head = queue[0];
  useEffect(() => {
    if (head && !shownAt.current[head.id]) shownAt.current[head.id] = Date.now();
  }, [head]);

  /**
   * Action terminée → on enchaîne, et on retient combien de temps ça a pris.
   * Renvoie `false`, sans rien retirer, si l'enregistrement n'a pas réussi.
   */
  const complete = useCallback(async (action: NextAction) => {
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    if (!uid) return false;
    // Jour local, comme les habitudes et les tâches.
    const today = format(new Date(), "yyyy-MM-dd");

    try {
      if (action.source === "tache") {
        const { data, error } = await supabase.from("todo_items").update({ done: true }).eq("id", action.rowId).select("id");
        if (error || !data?.length) return false;
      } else if (action.source === "business") {
        const { data, error } = await supabase
          .from("business_contacts")
          .update({ last_exchange_date: today, followup_date: null, next_action: null })
          .eq("id", action.rowId)
          .select("id");
        if (error || !data?.length) return false;
        // L'historique est secondaire : la relance, elle, est bien enregistrée.
        await supabase
          .from("business_interactions")
          .insert({ user_id: uid, contact_id: action.rowId, type: "relance" });
      } else if (action.source === "habitude") {
        const { error } = await supabase
          .from("habit_checks")
          .upsert({ user_id: uid, habit_id: action.rowId, day: today }, { onConflict: "habit_id,day" });
        if (error) return false;
      } else {
        return false;
      }
    } catch {
      return false;
    }

    setQueue((q) => q.filter((a) => a.id !== action.id));
    navigator.vibrate?.(12);
    const started = shownAt.current[action.id];
    delete shownAt.current[action.id];

    // Mesure crédible seulement : entre 20 secondes et 1 h 30.
    if (started) {
      const minutes = (Date.now() - started) / 60000;
      if (minutes >= 0.33 && minutes <= 90) {
        await supabase.from("pulse_action_durations").insert({
          user_id: uid,
          source: action.source,
          domain: action.domain,
          length_bucket: bucketOf(action.label),
          minutes: Math.round(minutes * 10) / 10,
        });
      }
    }
    emitPulseChange();
    return true;
  }, []);

  /** Une tâche reportée change de date ; les autres actions passent simplement plus tard dans la file. */
  const skip = useCallback(
    async (action: NextAction) => {
      if (action.source === "tache") {
        const { data, error } = await supabase
          .from("todo_items")
          .update(rescheduleFields(nextDayKey(format(new Date(), "yyyy-MM-dd"))))
          .eq("id", action.rowId)
          .select("id");
        if (error || !data?.length) return false;
      }
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return action.source === "tache";
      const { error } = await supabase.from("pulse_action_skips").insert({
        user_id: auth.user.id,
        action_key: action.id,
        source: action.source,
        domain: action.domain,
        length_bucket: bucketOf(action.label),
        brain_state: brainState,
      });
      // Pour une tâche, la nouvelle date suffit ; sinon c'est ce repère qui compte.
      if (error && action.source !== "tache") return false;
      setQueue((q) => [...q.filter((a) => a.id !== action.id), action]);
      navigator.vibrate?.(8);
      emitPulseChange();
      return true;
    },
    [brainState],
  );

  /**
   * Reprendre la prochaine action : on réécrit son libellé (tâches uniquement),
   * sans créer de doublon ni perdre l'historique.
   */
  const rename = useCallback(async (action: NextAction, label: string) => {
    const title = label.trim();
    if (!title || action.source !== "tache") return false;
    const { data, error } = await supabase
      .from("todo_items")
      .update({ title })
      .eq("id", action.rowId)
      .select("id");
    if (error || !data?.length) return false;
    setQueue((q) => q.map((a) => (a.id === action.id ? { ...a, label: title } : a)));
    navigator.vibrate?.(10);
    emitPulseChange();
    return true;
  }, []);

  // Une action cochée ici se met aussi à jour là-bas (bloc ↔ badge flottant).
  useEffect(() => onPulseChange(reload), [reload]);

  return {
    next: queue[0] ?? null,
    /** Les deux suivantes, montrées seulement les jours GO. */
    others: queue.slice(1, 3),
    remaining: queue.length,
    loading,
    partial,
    complete,
    skip,
    rename,
    reload,
  };
}
