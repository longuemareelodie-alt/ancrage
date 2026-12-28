import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Check, LineChart, RotateCcw, Sparkles } from "lucide-react";
import { BRAIN_STATES, usePulseState } from "@/hooks/usePulseState";
import { useNextAction } from "@/hooks/useNextAction";
import { MASCOTS, mascotOf } from "@/data/pulseMascots";
import { toast } from "@/hooks/use-toast";
import HelpNowBlock from "@/components/pulse/HelpNowBlock";
import PulseDictation from "@/components/pulse/PulseDictation";
import MascotAvatar from "@/components/pulse/MascotAvatar";
import SpeakButton from "@/components/pulse/SpeakButton";
import { STYLE_FOR_STATE, voiceForChild } from "@/data/softVoices";
import { useCopilotProfile } from "@/hooks/useCopilotProfile";
import type { CopilotPreferences } from "@/lib/copilotProfile";

/**
 * PULSE — le moteur quotidien, posé en haut d'« Aujourd'hui ».
 * Deux gestes seulement : dire comment va ta tête, puis faire UNE chose.
 */
const PulseBlock = ({ onChange }: { onChange?: () => void }) => {
  const copilotFocused = useRef(false);
  const navigate = useNavigate();
  const { state, save } = usePulseState();
  const { next, others, remaining, loading, partial, complete, skip, rename, reload } = useNextAction(state);
  const { profile, savePreferences, saving } = useCopilotProfile();
  const direct = profile.preferences.tone === "direct";
  const [changing, setChanging] = useState(false);
  const today = BRAIN_STATES.find((s) => s.id === state);

  const updatePreferences = async (patch: Partial<CopilotPreferences>) => {
    try {
      await savePreferences({ ...profile.preferences, ...patch });
    } catch {
      toast({ description: "Ta préférence n'a pas pu être enregistrée. Réessaie dans un instant." });
    }
  };

  const hint = BRAIN_STATES.find((s) => s.id === state)?.hint;

  const handleDone = async () => {
    if (!next) return;
    if (!(await complete(next))) {
      toast({ description: "Ça n'a pas pu être enregistré. Rien n'est coché." });
      return;
    }
    toast({ description: direct ? "C'est fait." : "C'est fait. Tu peux respirer." });
    onChange?.();
  };

  const handleSkip = async () => {
    if (!next) return;
    const saved = await skip(next);
    toast({
      description: saved
        ? next.source === "tache"
          ? "C'est reporté à demain. Rien n'est perdu."
          : "C'est noté pour plus tard."
        : "Je n'ai pas pu l'enregistrer. Réessaie dans un instant.",
    });
    if (saved) onChange?.();
  };

  return (
    <section id="copilote" tabIndex={-1} aria-label="Copilote" ref={(el) => { if (el && !copilotFocused.current && new URLSearchParams(window.location.search).get("copilote") === "1") { copilotFocused.current = true; requestAnimationFrame(() => { el.scrollIntoView({ block: "start" }); el.focus({ preventScroll: true }); }); } }} className="rounded-[24px] border border-border/70 bg-card px-5 py-5 outline-none">
      {/* 1 — État du cerveau du jour */}
      {/* Déjà répondu aujourd'hui : on rappelle la réponse au lieu de reposer la question. */}
      {today && !changing ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">Ta tête aujourd'hui : {today.dot} {today.label}</p>
          <button type="button" onClick={() => setChanging(true)} className="min-h-11 text-xs font-semibold text-primary-dark underline">Modifier</button>
        </div>
      ) : (
        <>
      <p className="text-sm font-semibold text-foreground">
        Comment fonctionne ta tête aujourd'hui ?
      </p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {BRAIN_STATES.map((s) => {
          const active = state === s.id;
          return (
            <motion.button
              key={s.id}
              whileTap={{ scale: 0.92 }}
              onClick={() => { setChanging(false); void save(s.id); }}
              aria-pressed={active}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border py-2.5 transition-colors ${
                active
                  ? "border-primary bg-primary/10"
                  : "border-border/60 bg-secondary/30 hover:border-primary/40"
              }`}
            >
              <span className="text-base leading-none">{s.dot}</span>
              <span className="text-[11px] font-medium text-foreground">{s.label}</span>
            </motion.button>
          );
        })}
      </div>
        </>
      )}
      <div className="mt-3 flex items-center justify-between gap-3">
        {hint ? (
          <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
        ) : (
          <span />
        )}
        <div className="flex shrink-0 items-center gap-2">
          {state && hint && (
            <SpeakButton text={hint} style={STYLE_FOR_STATE[state]} label="Écouter" />
          )}
          <Link
            to="/pulse/mon-rythme"
            className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-primary"
          >
            <LineChart className="h-3.5 w-3.5" strokeWidth={2} />
            Mon rythme
          </Link>
        </div>
      </div>


      {/* 2 — Éclosia m'aide maintenant */}
      <HelpNowBlock next={next ? { title: next.label, to: next.to } : null} />

      {/* 3 — Prochaine action : une seule, jamais une liste */}
      <div className="mt-4 rounded-[20px] border border-border/60 bg-secondary/25 px-4 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          ⚡ Prochaine action
        </p>

        {partial && !loading && (
          <p role="alert" className="mt-2 text-xs text-muted-foreground">
            Je n'ai pas pu tout lire : cette suggestion peut être incomplète.{" "}
            <button type="button" onClick={reload} className="min-h-9 font-semibold text-primary-dark underline">Réessayer</button>
          </p>
        )}

        {state === "ko" ? (
          <>
            <p className="mt-3 text-sm leading-relaxed text-foreground">
              <span className="block font-semibold">{direct ? "Journée sans objectif." : "On fait simple aujourd'hui. ❤️"}</span>
              {direct ? "Rien n'est attendu." : "Rien n'est attendu de toi. Tenir, c'est déjà beaucoup."}
            </p>
            <button
              onClick={() => navigate("/moi/apaisement")}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
            >
              M'apaiser
              <ArrowRight className="h-4 w-4" strokeWidth={2} />
            </button>
            <Link
              to="/pulse/vider-ma-tete"
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-border/70 px-5 py-3 text-sm font-semibold text-foreground transition-transform active:scale-[0.98]"
            >
              <Sparkles className="h-4 w-4" strokeWidth={1.75} />
              Vider ma tête
            </Link>
          </>
        ) : next ? (
          <>
            <div className="mt-3 flex items-start gap-3">
              {mascotOf(next.domain) && (
                <MascotAvatar mascot={mascotOf(next.domain)} size={38} />
              )}
              <div className="min-w-0">
                <p className="text-base font-semibold leading-snug text-foreground">{next.label}</p>
                {next.who && (
                  <p className="mt-1 text-xs font-medium text-primary">pour {next.who}</p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  {next.minutes} min
                  {next.learned ? " (d'après tes habitudes)" : " (estimation)"}
                  {remaining > 1 ? ` · ${remaining - 1} autre${remaining > 2 ? "s" : ""} ensuite` : ""}
                </p>
                {profile.preferences.guidance === "contexte" && next.reason && (
                  <p className="mt-1 text-xs text-primary-dark">{next.reason}</p>
                )}
                <div className="mt-2">
                  <SpeakButton
                    text={`${next.label}${next.who ? `, pour ${next.who}` : ""}. Environ ${next.minutes} minutes.`}
                    voice={next.profileId ? voiceForChild(next.profileId) : undefined}
                    style={state ? STYLE_FOR_STATE[state] : undefined}
                    label="Écouter ma prochaine action"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={() => navigate(next.to)}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
              >
                Je m'y mets
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </button>
              {next.completable && (
                <button
                  onClick={handleDone}
                  aria-label="C'est fait"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border/70 text-foreground transition-transform active:scale-95"
                >
                  <Check className="h-4 w-4" strokeWidth={2} />
                </button>
              )}
              <button
                onClick={() => void handleSkip()}
                aria-label="Reporter"
                className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-border/70 px-3.5 text-xs font-semibold text-muted-foreground transition-transform active:scale-95"
              >
                Reporter
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>

            {state === "go" && others.length > 0 && (
              <details className="mt-3 group">
                <summary className="cursor-pointer list-none text-xs font-semibold text-primary">
                  Voir {others.length} autre{others.length > 1 ? "s" : ""}
                </summary>
                <ul className="mt-2 space-y-1.5">
                  {others.map((o) => (
                    <li key={o.id}>
                      <Link to={o.to} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-card px-3 py-2 text-sm text-foreground">
                        <span className="min-w-0 truncate">{o.label}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{o.minutes} min</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        ) : loading ? (
          <p role="status" className="mt-3 text-sm text-muted-foreground">Je regarde ta journée…</p>
        ) : partial ? null : (
          <>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {profile.preferences.availableMinutes
                ? `Rien de prévu ne rentre dans ${profile.preferences.availableMinutes} min. Tu peux choisir un autre créneau, sans rien changer à tes tâches.`
                : "Rien ne t'attend pour l'instant 🌸"}
            </p>
            <Link
              to="/pulse/vider-ma-tete"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-border/70 px-5 py-3 text-sm font-semibold text-foreground transition-transform active:scale-[0.98]"
            >
              <Sparkles className="h-4 w-4" strokeWidth={1.75} />
              Vider ma tête
            </Link>
          </>
        )}

        {/* 🎙️ Dictée vocale : parler plutôt que taper */}
        <PulseDictation
          onAdded={onChange}
          nextLabel={next?.completable ? next.label : null}
          onReplace={
            next?.completable
              ? async (text) => {
                  const ok = await rename(next, text);
                  if (ok) onChange?.();
                  return ok;
                }
              : undefined
          }
        />
      </div>

      <details className="mt-4 rounded-[20px] border border-border/60 bg-card px-4 py-3">
        <summary className="cursor-pointer list-none text-xs font-semibold text-primary-dark">
          Adapter les suggestions de Nanãh
        </summary>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Nanãh utilise seulement ce que tu as renseigné. Tu peux changer ces choix à tout moment.
        </p>
        <fieldset disabled={saving} className="mt-4">
          <legend className="text-xs font-semibold text-foreground">Mon temps disponible</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[5, 10, 20, 30, 60].map((minutes) => (
              <button
                key={minutes}
                type="button"
                aria-pressed={profile.preferences.availableMinutes === minutes}
                onClick={() => void updatePreferences({ availableMinutes: minutes })}
                className={`min-h-[40px] rounded-full border px-3 text-xs font-medium ${profile.preferences.availableMinutes === minutes ? "border-primary bg-primary/10 text-foreground" : "border-border/70 text-muted-foreground"}`}
              >
                {minutes} min
              </button>
            ))}
            <button
              type="button"
              aria-pressed={profile.preferences.availableMinutes === null}
              onClick={() => void updatePreferences({ availableMinutes: null })}
              className={`min-h-[40px] rounded-full border px-3 text-xs font-medium ${profile.preferences.availableMinutes === null ? "border-primary bg-primary/10 text-foreground" : "border-border/70 text-muted-foreground"}`}
            >
              Sans limite
            </button>
          </div>
        </fieldset>
        <fieldset disabled={saving} className="mt-4">
          <legend className="text-xs font-semibold text-foreground">Mon accompagnement</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              ["essentiel", "Juste l'action"],
              ["contexte", "Avec le pourquoi"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={profile.preferences.guidance === value}
                onClick={() => void updatePreferences({ guidance: value })}
                className={`min-h-[40px] rounded-full border px-3 text-xs font-medium ${profile.preferences.guidance === value ? "border-primary bg-primary/10 text-foreground" : "border-border/70 text-muted-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        {saving && <p role="status" className="mt-3 text-xs text-muted-foreground">Enregistrement…</p>}
      </details>

      {/* 3 — L'équipe : six compagnons, six domaines */}
      <div className="mt-4 border-t border-border/60 pt-3">
        <p className="pb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Ton équipe
        </p>
        <div className="grid grid-cols-6 gap-1.5">
          {MASCOTS.map((m, i) => (
            <Link
              key={m.domain}
              to={m.to}
              aria-label={`${m.name} — ${m.label}`}
              className="flex flex-col items-center gap-1"
            >
              <MascotAvatar mascot={m} size={34} alive index={i} className="mascot-tap" />
              <span className="text-[9.5px] leading-tight text-muted-foreground">{m.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PulseBlock;
