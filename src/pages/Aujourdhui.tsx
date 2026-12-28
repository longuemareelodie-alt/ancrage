import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  BatteryMedium,
  CalendarCheck,
  ChevronRight,
  Clock,
  Heart,
  ListChecks,
  Pill,
  Plus,
  CheckCircle2,
  Receipt,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTodayFeed } from "@/hooks/useTodayFeed";
import { useWidgetSync } from "@/hooks/useWidgetSync";
import { BRAIN_STATES, usePulseState } from "@/hooks/usePulseState";
import { emitPulseChange } from "@/lib/pulseBus";

import SoftWhisper from "@/components/SoftWhisper";
import PulseBlock from "@/components/pulse/PulseBlock";
import PersonalizeBanner from "@/components/PersonalizeBanner";
import rabbit from "@/assets/nanah/reference-rabbit.asset.json";
import { celebrate } from "@/lib/gentleBadges";

import { toast } from "@/hooks/use-toast";
import { deviceTimeZone, feelingLabel } from "@/lib/personalContext";
import { dayLoad } from "@/lib/dayPlan";
import { useInterfacePrefs } from "@/lib/interfacePrefs";
import { SPACES, isSpaceActive, useActiveSpaces } from "@/lib/spaces";
import { shortcutsFor } from "@/data/shortcuts";
import { useCopilotProfile } from "@/hooks/useCopilotProfile";
import { getCachedAddressLabel, hasCompletedOnboarding, markOnboardingDone } from "@/lib/onboarding";

/**
 * « Aujourd'hui » — un écran léger, calqué sur la maquette Nanãh :
 * bonjour, plan du jour, trois repères, trois priorités, une tâche à ajouter.
 * Le copilote et le bilan restent accessibles, repliés sous l'essentiel.
 */

const MOODS = [
  { id: "stable", type: "positive" as const, emoji: "😊", label: "Ça va" },
  { id: "neutre", type: "positive" as const, emoji: "😐", label: "Bof" },
  { id: "submergee", type: "negative" as const, emoji: "😢", label: "Submergée" },
  { id: "epuisee", type: "negative" as const, emoji: "😴", label: "Épuisée" },
  { id: "enervee", type: "negative" as const, emoji: "😤", label: "Énervée" },
  { id: "anxieuse", type: "negative" as const, emoji: "😰", label: "Anxieuse" },
];

const KIND_ICON = {
  rdv: Clock,
  medicament: Pill,
  tache: CheckCircle2,
  facture: Receipt,
  routine: Clock,
  document: Receipt,
};

/** Phrases douces, jamais culpabilisantes — une par jour, en rotation. */
const DAILY_PHRASES = [
  "Aujourd'hui aussi, un petit pas suffit.",
  "Tu fais déjà de ton mieux, et c'est assez.",
  "Tu peux poser ce que tu portes, un instant.",
  "Rien n'est en retard ici. Tout peut attendre demain.",
  "Respire. Le reste peut attendre deux minutes.",
  "Ce que tu tiens est lourd. Tu le tiens quand même.",
  "Un jour à la fois. C'est déjà beaucoup.",
];

const dayIndex = () => Math.floor(Date.now() / 86_400_000);

const greeting = () => {
  const h = new Date().getHours();
  if (h < 6) return "Cette nuit";
  if (h < 12) return "Bonjour";
  if (h < 18) return "Bel après-midi";
  return "Bonsoir";
};

const Aujourdhui = () => {
  const feed = useTodayFeed();
  useWidgetSync(feed);
  const pulse = usePulseState();
  const prefs = useInterfacePrefs();
  const { spaces } = useActiveSpaces();
  const { profile: copilot } = useCopilotProfile();
  const direct = copilot.preferences.tone === "direct";
  // Accueil d'origine tant que la personne n'a pas demandé à l'adapter.
  const uses = (id: "moi" | "famille" | "organisation") => !prefs.homeAdapted || isSpaceActive(id);
  const mySpaces = SPACES.filter((s) => spaces.includes(s.id) && isSpaceActive(s.id));

  const navigate = useNavigate();
  const [savedMood, setSavedMood] = useState<string | null>(null);
  const [panel, setPanel] = useState<"energie" | "humeur" | null>(null);
  const [adding, setAdding] = useState(false);
  const [newTask, setNewTask] = useState("");
  const [busy, setBusy] = useState(false);
  const copilotOpen = new URLSearchParams(window.location.search).get("copilote") === "1";

  // Premier passage : on propose l'accueil personnalisé, jamais imposé deux fois.
  useEffect(() => {
    if (hasCompletedOnboarding()) return;
    // Déjà vu sur un autre appareil ? On ne le remontre pas.
    let alive = true;
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data, error } = await supabase.from("profiles").select("onboarding_completed_at").eq("user_id", auth.user.id).maybeSingle();
      if (!alive || error) return;
      if (data?.onboarding_completed_at) markOnboardingDone(false);
      else navigate("/bienvenue", { replace: true });
    })();
    return () => { alive = false; };
  }, [navigate]);

  /** Formule d'appel choisie pendant l'accueil, sinon le prénom. */
  const addressLabel = getCachedAddressLabel() || feed.firstName;

  const phrase = DAILY_PHRASES[dayIndex() % DAILY_PHRASES.length];

  const saveMood = async (mood: (typeof MOODS)[number]) => {
    setSavedMood(mood.id);
    // Retour haptique discret quand l'appareil le permet.
    navigator.vibrate?.(12);
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    const { error } = uid
      ? await supabase.from("emotion_checkins").insert({
          user_id: uid,
          emotion: mood.id,
          emotion_type: mood.type,
          device_timezone: deviceTimeZone(),
        })
      : { error: new Error("signed out") };
    if (error) {
      setSavedMood(null);
      toast({ description: "Je n'ai pas pu enregistrer. Réessaie dans un instant." });
      return;
    }
    await supabase
      .from("profiles")
      .update({ last_emotion: mood.id, last_checkin_date: new Date().toISOString().slice(0, 10) })
      .eq("user_id", uid);
    toast({ description: direct ? "C'est noté." : "C'est noté. Merci de t'être écoutée." });
    celebrate("first_emotion");
    emitPulseChange();
    feed.reload();
    if (mood.type === "negative") navigate("/moi/apaisement");
  };

  const done = feed.checkedInToday || savedMood;
  const energy = BRAIN_STATES.find((s) => s.id === pulse.state);
  const summary = feed.summary;
  const crowded = summary && feed.todoCount !== null && dayLoad(pulse.state, feed.todoCount, summary.priorities.length, summary.commitments).crowded;

  const addTask = async (e: FormEvent) => {
    e.preventDefault();
    const title = newTask.trim();
    if (!title || busy) return;
    setBusy(true);
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    const { error } = uid
      ? await supabase.from("todo_items").insert({ user_id: uid, title, due_date: new Date().toISOString().slice(0, 10), priority: "normal" })
      : { error: new Error("signed out") };
    setBusy(false);
    if (error) return void toast({ description: "Je n'ai pas pu ajouter la tâche. Réessaie dans un instant." });
    setNewTask("");
    setAdding(false);
    emitPulseChange();
    feed.reload();
  };

  const completeTask = async (feedId: string) => {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.from("todo_items").update({ done: true }).eq("id", feedId.slice(1));
    setBusy(false);
    if (error) return void toast({ description: "Je n'ai pas pu cocher cette tâche. Réessaie dans un instant." });
    toast({ description: direct ? "C'est fait." : "C'est fait. Tu peux respirer." });
    emitPulseChange();
    feed.reload();
  };

  const tile = "flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-[18px] border border-border/60 bg-card px-2 py-3 text-center nanah-card";

  return (
    <div className="nanah-space nanah-today min-h-screen bg-background">
      <div className="mx-auto w-full max-w-lg px-5 pt-4 pb-10">
        {/* 1 — Bonjour + lapin */}
        <header className="nanah-heading flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-foreground">
              {greeting()}
              {addressLabel ? ` ${addressLabel}` : ""} ♡
            </h1>
            {!prefs.quietHome && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{phrase}</p>}
          </div>
          <img src={rabbit.url} alt="" className="nanah-rabbit !h-24 !w-24" />
        </header>

        {/* 2 — Aujourd'hui : plan du jour + trois repères */}
        <section aria-label="Aujourd'hui" className="nanah-today-panel mt-3 rounded-[24px] p-4">
          <h2 className="px-1 text-lg font-semibold text-foreground">Aujourd'hui</h2>
          {uses("organisation") && (
          <Link to="/organisation" className="nanah-card mt-3 flex min-h-[52px] items-center gap-3 rounded-[18px] border border-border/60 bg-card px-4 text-sm font-semibold text-foreground">
            <CalendarCheck className="h-5 w-5 text-primary-dark" strokeWidth={1.75} />
            <span className="flex-1">Mon plan du jour</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
          )}

          <div className="mt-3 px-1 text-sm leading-relaxed text-muted-foreground" aria-live="polite">
            {feed.summaryError ? (
              <p role="alert">Je n'ai pas pu réunir ta journée. <button type="button" onClick={feed.reload} className="min-h-11 font-semibold text-primary-dark underline">Réessayer</button></p>
            ) : summary ? (
              <>
                <p>{summary.commitments} rendez-vous ou événement{summary.commitments > 1 ? "s" : ""}{feed.todoCount !== null ? ` · ${feed.todoCount} tâche${feed.todoCount > 1 ? "s" : ""} à faire` : " · Tâches indisponibles"}</p>
                {crowded && <p className="mt-1 font-medium text-foreground">{direct ? "Journée chargée : garde une seule action." : "Ta journée semble bien remplie. Tu peux garder un seul petit pas et laisser le reste pour plus tard."}</p>}
                {!copilot.compact && (summary.tasksDone > 0 || summary.habitsDone > 0) && <p className="mt-1">Déjà avancé : {summary.tasksDone} tâche{summary.tasksDone > 1 ? "s" : ""} du jour cochée{summary.tasksDone > 1 ? "s" : ""} · {summary.habitsDone} habitude{summary.habitsDone > 1 ? "s" : ""} cochée{summary.habitsDone > 1 ? "s" : ""}.{direct ? "" : " Chaque petit pas compte."}</p>}
                {uses("moi") && (
                <div className="mt-1 flex flex-wrap gap-x-4">
                  <Link to="/moi/habitudes" className="inline-flex min-h-11 items-center text-xs font-medium text-primary-dark">{summary.habits} habitude{summary.habits > 1 ? "s" : ""} en cours</Link>
                  <Link to="/moi/objectifs" className="inline-flex min-h-11 items-center text-xs font-medium text-primary-dark">{summary.goals} objectif{summary.goals > 1 ? "s" : ""} en cours</Link>
                </div>
                )}
                <Link to="/aujourdhui?copilote=1" className="inline-flex min-h-11 items-center text-xs font-semibold text-primary-dark">Choisir mon prochain petit pas <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" /></Link>
              </>
            ) : feed.summaryLoading ? <p>Je réunis ta journée…</p> : null}
          </div>

          <div className="mt-3 grid auto-cols-fr grid-flow-col gap-2.5">
            {uses("organisation") && <Link to="/organisation" className={tile}>
              <ListChecks className="h-5 w-5 text-primary-dark" strokeWidth={1.75} />
              <span className="text-xs font-semibold text-foreground">Mes tâches</span>
              <span className="text-[11px] text-muted-foreground">{feed.todoCount === null ? "\u00a0" : `(${feed.todoCount})`}</span>
            </Link>}
            <button type="button" aria-expanded={panel === "energie"} onClick={() => setPanel(panel === "energie" ? null : "energie")} className={tile}>
              <BatteryMedium className="nanah-sage h-5 w-5" strokeWidth={1.75} />
              <span className="text-xs font-semibold text-foreground">Mon énergie</span>
              <span className="text-[11px] text-muted-foreground">{energy ? `${energy.dot} ${energy.label}` : "À choisir"}</span>
            </button>
            {uses("moi") && (
            <button type="button" aria-expanded={panel === "humeur"} onClick={() => setPanel(panel === "humeur" ? null : "humeur")} className={tile}>
              <Heart className="h-5 w-5 text-primary-dark" strokeWidth={1.75} />
              <span className="text-xs font-semibold text-foreground">Mon humeur</span>
              <span className="text-[11px] text-muted-foreground">{done ? feelingLabel(savedMood || feed.lastEmotion || "") || "Notée ♡" : "À choisir"}</span>
            </button>
            )}
          </div>

          {panel === "energie" && (
            <div className="nanah-card mt-2.5 rounded-[18px] border border-border/60 bg-card p-3">
              <p className="text-xs font-semibold text-foreground">Comment fonctionne ta tête aujourd'hui ?</p>
              <div className="mt-2.5 grid grid-cols-4 gap-2">
                {BRAIN_STATES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={pulse.state === s.id}
                    onClick={() => void pulse.save(s.id)}
                    className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border ${pulse.state === s.id ? "border-primary bg-primary/10" : "border-border/60"}`}
                  >
                    <span className="text-sm leading-none">{s.dot}</span>
                    <span className="text-[11px] font-medium text-foreground">{s.label}</span>
                  </button>
                ))}
              </div>
              {energy && <p className="mt-2.5 text-xs text-muted-foreground">{energy.hint}</p>}
            </div>
          )}

          {panel === "humeur" && uses("moi") && (
            <div className="nanah-card mt-2.5 rounded-[18px] border border-border/60 bg-card p-3">
              {done ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">Tu t'es écoutée aujourd'hui. C'est déjà beaucoup.</p>
                  <Link to="/moi/emotions" className="text-xs font-semibold text-primary-dark">Voir</Link>
                </div>
              ) : (
                <>
                  <p className="text-xs font-semibold text-foreground">Comment te sens-tu aujourd'hui ?</p>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {MOODS.map((m) => (
                      <button key={m.id} type="button" onClick={() => void saveMood(m)} className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-border/60 px-1 text-[11px] font-medium text-foreground">
                        <span className="text-base leading-none">{m.emoji}</span>
                        {m.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {prefs.homeAdapted && mySpaces.length > 0 && (
          <nav aria-label="Mes espaces" className="mt-4 flex flex-wrap gap-2">
            {mySpaces.map((s) => (
              <Link key={s.id} to={s.to} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border/60 bg-card px-4 text-sm font-medium text-foreground">
                <span aria-hidden="true">{s.mascot}</span>{s.label}
              </Link>
            ))}
          </nav>
        )}
        {prefs.shortcuts && (
          <nav aria-label="Mes raccourcis" className="mt-4 grid grid-cols-2 gap-2">
            {shortcutsFor(prefs.shortcuts).map((s) => (
              <Link key={s.id} to={s.to} className="nanah-card flex min-h-[52px] items-center gap-2 rounded-[18px] border border-border/60 bg-card px-3 py-2 text-xs font-semibold text-foreground">
                <s.icon className="h-4 w-4 shrink-0 text-primary-dark" strokeWidth={1.75} />{s.label}
              </Link>
            ))}
          </nav>
        )}

        {/* 3 — Mes priorités du jour : trois maximum */}
        <section aria-label="Mes priorités du jour" className="nanah-card mt-4 rounded-[22px] border border-border/60 bg-card px-4 py-4">
          <h2 className="text-sm font-semibold text-foreground">Mes priorités du jour</h2>
          {feed.loading ? (
            <p className="mt-3 text-sm text-muted-foreground">Un instant…</p>
          ) : feed.prioritiesError || feed.summaryError ? (
            <p role="alert" className="mt-3 text-sm text-muted-foreground">Certaines priorités sont indisponibles. <button type="button" onClick={feed.reload} className="min-h-11 font-semibold text-primary-dark underline">Réessayer</button></p>
          ) : feed.now.length > 0 ? (
            <ul className="mt-2 divide-y divide-border/50">
              {feed.now.map((item) => {
                const Icon = KIND_ICON[item.kind];
                return (
                  <li key={item.id} className="flex min-h-[44px] items-center gap-3">
                    {item.kind === "tache" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void completeTask(item.id)}
                        aria-label={`Cocher « ${item.label} »`}
                        className="flex h-11 w-6 shrink-0 items-center justify-center"
                      >
                        <span className="h-[18px] w-[18px] rounded-[5px] border-[1.5px] border-primary-dark/50" />
                      </button>
                    ) : (
                      <span className="flex w-6 shrink-0 justify-center">
                        <Icon className="h-4 w-4 text-primary-dark" strokeWidth={1.75} />
                      </span>
                    )}
                    <Link to={item.to} className="flex min-w-0 flex-1 items-center gap-2 py-2 text-sm text-foreground">
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {(item.urgent || item.priority) && <span className="shrink-0 text-[10px] font-medium text-primary-dark">{item.urgent ? "À reprendre" : "Priorité"}</span>}
                      {item.time && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{item.time}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">Aujourd'hui est une journée légère 🌸</p>
          )}
        </section>

        {adding ? (
          <form onSubmit={addTask} className="mt-4 flex items-center gap-2">
            <input
              autoFocus
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              maxLength={200}
              aria-label="Nouvelle tâche"
              placeholder="Une petite chose à faire…"
              className="min-h-[48px] min-w-0 flex-1 rounded-full border border-border bg-card px-4 text-base text-foreground outline-none focus:border-primary"
            />
            <button type="submit" disabled={busy || !newTask.trim()} className="min-h-[48px] shrink-0 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              Ajouter
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="mx-auto mt-4 flex min-h-[48px] w-full max-w-[260px] items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]">
            <Plus className="h-4 w-4" strokeWidth={2} />
            Ajouter une tâche
          </button>
        )}

        {/* 4 — Le reste, replié : rien ne disparaît, rien n'encombre */}
        <div className="mt-6 space-y-2.5">
          <details open={copilotOpen || undefined} className="group rounded-[18px] border border-border/60 bg-card/70">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 px-4 text-sm font-semibold text-foreground">
              <Sparkles className="h-5 w-5 text-primary-dark" strokeWidth={1.75} />
              <span className="flex-1">Mon copilote Nanãh</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-90" />
            </summary>
            <div className="px-1 pb-1">
              <PulseBlock onChange={feed.reload} />
            </div>
          </details>

          <Link to="/bilan-journee" className="flex min-h-[52px] items-center gap-3 rounded-[18px] border border-border/60 bg-card/70 px-4 text-sm font-semibold text-foreground">
            <CheckCircle2 className="nanah-sage h-5 w-5" strokeWidth={1.75} />
            <span className="flex-1">Faire le bilan de ma journée</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>

          {uses("famille") && feed.kids.map((k) => (
            <Link key={k.id} to={k.to} className="flex min-h-[52px] items-center gap-3 rounded-[18px] border border-border/60 bg-card/70 px-4 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary/60 text-xs font-semibold text-foreground">
                {k.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold text-foreground">{k.name}</span>
                <span className="line-clamp-1 break-words text-xs text-muted-foreground">{k.action}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </div>

        <div className="mt-5">
          {!prefs.quietHome && <SoftWhisper />}
          <PersonalizeBanner />
        </div>
      </div>
    </div>
  );
};

export default Aujourdhui;
