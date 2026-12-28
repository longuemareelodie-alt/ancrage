import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { Link, useNavigate } from "react-router-dom";
import { format, subDays } from "date-fns";
import { ArrowRight, Check, Loader2, Mic, PenLine, Square, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { feelingDayBounds, fetchFeelingNotedToday, nextGoalSteps } from "@/lib/personalContext";
import { useVoiceDictation } from "@/hooks/useVoiceDictation";
import { helpNow, type HelpAction, type HelpContext, type HelpResult } from "@/lib/helpNow";
import { toast } from "@/hooks/use-toast";
import { useCopilotProfile } from "@/hooks/useCopilotProfile";
import { nextStep, readDemarches } from "@/lib/demarches";
import { isSpaceActive, loadSpaces } from "@/lib/spaces";
import { getInterfacePrefs } from "@/lib/interfacePrefs";
import { emitPulseChange } from "@/lib/pulseBus";
import CopilotConfirm, { type Pending, type Receipt } from "@/components/pulse/CopilotConfirm";

/**
 * 🆘 « Éclosia m'aide maintenant » — on décrit, Éclosia oriente vers UNE aide.
 * Les données lues sont uniquement celles du compte connecté, et seulement dans
 * les espaces affichés. Le journal privé n'est jamais lu. Rien n'est créé ni
 * modifié sans confirmation.
 */

/** Le fil, gardé le temps d'ouvrir un lien et de revenir : en mémoire seulement. */
let leftWith: { uid: string; text: string } | null = null;

const none = Promise.resolve({ data: [] as never[], error: null });

const HelpNowBlock = ({ next }: { next: { title: string; to: string } | null }) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { user } = useAuth();
  const [result, setResult] = useState<HelpResult | null>(null);
  const [more, setMore] = useState(false);
  const [detail, setDetail] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const resume = useRef<string | null>(null);
  /** Change à chaque nouvelle demande : une réponse en retard est ignorée. */
  const request = useRef(0);
  const today = format(new Date(), "yyyy-MM-dd");
  const { profile: copilot } = useCopilotProfile();
  const direct = copilot.preferences.tone === "direct";
  const short = !!copilot.compact && !detail;

  const dictation = useVoiceDictation({
    onDone: (spoken) => {
      setOpen(true);
      setText((p) => (p.trim() ? `${p} ${spoken}` : spoken));
    },
    onError: (m) => toast({ description: m }),
  });

  const { data: ctx, isFetching: contextLoading, isError: contextError, refetch } = useQuery<HelpContext>({
    queryKey: ["help-now-context", user?.id, feelingDayBounds().start],
    enabled: open && !!user,
    queryFn: async () => {
      const uid = user!.id;
      // Un espace masqué n'est même pas lu.
      await loadSpaces().catch(() => undefined);
      const hiddenMenu = getInterfacePrefs().hiddenMenu;
      const moi = isSpaceActive("moi");
      const now = new Date();
      const day = format(now, "yyyy-MM-dd");
      const [family, contacts, supports, goals, feelingNoted, profile, openTasks, doneTasks, appointments, events, state] = await Promise.all([
        isSpaceActive("famille") ? supabase.from("family_medical_profiles").select("id, first_name").eq("user_id", uid) : none,
        isSpaceActive("business") ? supabase.from("business_contacts").select("id, first_name, last_exchange_date, next_action").eq("user_id", uid) : none,
        isSpaceActive("autonomie") ? supabase.from("autonomy_supports").select("id, title, support_type, profile_id").eq("user_id", uid).eq("archived", false).limit(200) : none,
        moi ? supabase.from("personal_goals").select("id, title, done, steps").eq("user_id", uid).eq("done", false).limit(20) : none,
        moi ? fetchFeelingNotedToday(uid) : Promise.resolve(undefined),
        supabase.from("profiles").select("personalization_prefs, reminders_enabled").eq("user_id", uid).limit(1),
        supabase.from("todo_items").select("id, title, done, due_date, priority").eq("user_id", uid).eq("done", false).order("due_date").limit(200),
        supabase.from("todo_items").select("id, title, done, due_date, priority").eq("user_id", uid).eq("done", true).gte("updated_at", subDays(now, 14).toISOString()).limit(50),
        supabase.from("appointments").select("title, appointment_at").eq("user_id", uid).gte("appointment_at", `${day}T00:00:00`).order("appointment_at").limit(50),
        supabase.from("agenda_events").select("title, event_date, event_time").eq("user_id", uid).gte("event_date", day).order("event_date").limit(50),
        // Même clé de jour que la saisie « Comment fonctionne ta tête ».
        supabase.from("pulse_daily_states").select("state").eq("user_id", uid).eq("day", now.toISOString().slice(0, 10)).limit(1),
      ]);
      const failed = [family, contacts, supports, goals, profile, openTasks, doneTasks, appointments, events, state].find((response) => response.error);
      if (failed) throw failed.error;
      const steps = new Map(nextGoalSteps(goals.data ?? []).map((g) => [g.id, g.step]));
      const muted = copilot.preferences.muted ?? [];
      return {
        family: family.data ?? [],
        contacts: contacts.data ?? [],
        supports: supports.data ?? [],
        goals: muted.includes("objectif") ? [] : (goals.data ?? []).map((g) => ({ title: g.title, step: steps.get(g.id) ?? null })),
        feelingNoted,
        demarches: hiddenMenu.includes("ressources") ? [] : readDemarches(profile.data?.[0]?.personalization_prefs)
          .filter((d) => !d.doneAt)
          .map((d) => ({ id: d.id, title: d.title, step: nextStep(d)?.label ?? null })),
        next: null,
        today: day,
        tasks: [...(openTasks.data ?? []), ...(doneTasks.data ?? [])],
        commitments: [
          ...(appointments.data ?? []).filter((a) => a.appointment_at).map((a) => {
            const at = new Date(a.appointment_at);
            return { title: a.title, date: format(at, "yyyy-MM-dd"), time: format(at, "HH:mm") };
          }),
          ...(events.data ?? []).map((e) => ({ title: e.title, date: e.event_date, time: e.event_time?.slice(0, 5) ?? null })),
        ],
        energy: (state.data?.[0]?.state as HelpContext["energy"]) ?? null,
        hiddenMenu,
        emailReminders: profile.data?.[0]?.reminders_enabled !== false,
      };
    },
  });

  const answer = async (value: string) => {
    if (!value.trim() || !ctx || contextError) return;
    const asked = request.current;
    // Relire aussi après une suppression ou un choix « passer » dans un autre écran.
    const fresh = await refetch();
    if (fresh.isError || !fresh.data || asked !== request.current) return;
    setResult(helpNow(value, { ...fresh.data, next }));
  };

  const run = async (value = text) => {
    request.current++;
    setMore(false);
    setDetail(false);
    setPending(null);
    setReceipts([]);
    await answer(value);
  };

  const reset = () => {
    request.current++;
    resume.current = null;
    setResult(null);
    setText("");
    setMore(false);
    setPending(null);
    setReceipts([]);
  };

  useEffect(() => {
    if (!user || leftWith?.uid !== user.id) return;
    setText(leftWith.text);
    setOpen(true);
    resume.current = leftWith.text;
    leftWith = null;
  }, [user?.id]);

  useEffect(() => {
    const value = resume.current;
    if (value === null || !ctx || contextLoading) return;
    resume.current = null;
    // Recalculé avec les informations relues : rien de périmé n'est réaffiché.
    setResult(helpNow(value, { ...ctx, next }));
  }, [ctx, contextLoading, next]);

  const leave = () => {
    if (user) leftWith = { uid: user.id, text };
  };

  const act = (a: HelpAction) => {
    if (a.kind === "go") {
      leave();
      return navigate(a.to);
    }
    if (a.kind === "relance") {
      const contact = ctx?.contacts.find((c) => c.id === a.contactId);
      return setPending({ kind: "relance", text, contactId: a.contactId, contactName: contact?.first_name ?? "ce contact", current: contact?.next_action ?? null });
    }
    if (a.kind === "task" || a.kind === "note" || a.kind === "need") setPending({ kind: a.kind, text });
  };

  const confirmed = (receipt: Receipt) => {
    setPending(null);
    setReceipts((list) => [...list, receipt]);
    toast({ description: receipt.message });
    emitPulseChange();
    void answer(text);
  };

  const known = result?.type === "answer" ? result.known ?? [] : [];

  return (
    <div className="mt-4 rounded-[20px] border border-primary/25 bg-primary/5 px-4 py-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">Besoin d'aide maintenant ?</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Dis-moi ce qui se passe. Nanãh t'aide à trouver quoi faire maintenant.
          </p>
        </div>
        {(open || result) && (
          <button onClick={() => { reset(); setOpen(false); }} aria-label="Fermer" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {!result && (
        <>
          {open && (
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              autoFocus
              placeholder="Ex. : Je dois partir dans 10 minutes et mon enfant refuse de s'habiller."
              className="mt-3 w-full resize-none rounded-[16px] border border-border/70 bg-card px-4 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary/50"
            />
          )}
          {open && contextLoading && <p role="status" className="mt-3 text-xs text-muted-foreground">Je retrouve tes proches et tes supports…</p>}
          {open && contextError && <div role="alert" className="mt-3 text-sm text-muted-foreground">Je n'ai pas pu retrouver tes informations. <button onClick={() => void refetch()} className="underline">Réessayer</button></div>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            {open ? (
              <button
                onClick={() => run()}
                disabled={!text.trim() || contextLoading || contextError || !ctx}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                M'aider <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button onClick={() => setOpen(true)} className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-border/70 bg-card px-4 text-sm font-semibold text-foreground">
                <PenLine className="h-4 w-4" /> Écrire
              </button>
            )}
            <button
              onClick={dictation.status === "recording" ? dictation.stop : dictation.start}
              disabled={dictation.status === "transcribing"}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-border/70 bg-card px-4 text-sm font-semibold text-foreground disabled:opacity-60"
            >
              {dictation.status === "transcribing" ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> J'écris…</>
              ) : dictation.status === "recording" ? (
                <><Square className="h-3.5 w-3.5" /> Arrêter</>
              ) : (
                <><Mic className="h-4 w-4" /> Dicter</>
              )}
            </button>
          </div>
        </>
      )}

      {result?.type === "question" && (
        <div className="mt-3">
          <p className="text-sm text-foreground">{result.question}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {result.choices.map((c) => (
              <button
                key={c.label}
                onClick={() => { const v = text + c.append; setText(v); run(v); }}
                className="min-h-[40px] rounded-full border border-border/70 bg-card px-4 text-sm text-foreground"
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {result?.type === "answer" && (
        <div className="mt-3 space-y-3">
          {receipts.length > 0 && (
            <ul role="status" className="space-y-1">
              {receipts.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-foreground">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-dark" />
                  <span>
                    {r.message}
                    {r.to && <> <Link to={r.to} onClick={leave} className="font-semibold text-primary-dark underline">{r.linkLabel}</Link></>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {!direct && <p className="font-serif text-lg leading-snug text-foreground">{result.lead}</p>}
          <dl className="space-y-1 text-xs">
            <div className="flex gap-2"><dt className="shrink-0 text-muted-foreground">J'ai compris :</dt><dd className="font-medium text-foreground">{result.situation}</dd></div>
            {result.person && <div className="flex gap-2"><dt className="text-muted-foreground">Pour :</dt><dd className="font-medium text-foreground">{result.person}</dd></div>}
            {!short && result.resource && <div className="flex gap-2"><dt className="text-muted-foreground">Ressource :</dt><dd className="font-medium text-foreground">{result.resource}</dd></div>}
          </dl>
          {known.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Dans tes informations</p>
              <ul className="mt-1">
                {known.map((k, i) => (
                  <li key={`${i}-${k.label}`}>
                    <Link to={k.to} onClick={leave} className="flex min-h-9 items-center justify-between gap-2 text-xs text-foreground">
                      <span className="min-w-0 break-words">{k.label}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-[16px] bg-card px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{result.basis === "notes" ? "D'après tes notes" : "Suggestion"}</p>
            <p className="mt-1 text-sm text-foreground">{result.firstAction}</p>
            {!short && result.steps && (
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-foreground">
                {result.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
            )}
            {!short && result.details?.map((d) => <p key={d} className="mt-1 text-xs text-muted-foreground">{d}</p>)}
          </div>
          {result.missing?.map((m) => <p key={m} className="text-xs text-muted-foreground">À préciser : {m}</p>)}
          {short && (result.steps || result.details || result.resource) && (
            <button type="button" onClick={() => setDetail(true)} className="min-h-9 text-xs font-semibold text-primary-dark underline">Voir le détail</button>
          )}
          {result.hiddenSpace && (
            <p className="text-xs text-muted-foreground">
              Cela concerne ton espace {result.hiddenSpace.label} (actuellement masqué). Tu peux l'ouvrir sans le réactiver.
            </p>
          )}
          {result.caution && <p className="text-xs text-muted-foreground">{result.caution}</p>}
          {pending && ctx ? (
            <CopilotConfirm
              pending={pending}
              uid={user!.id}
              today={today}
              emailReminders={ctx.emailReminders !== false}
              similar={known.filter((k) => k.label.startsWith("Déjà"))}
              onDone={confirmed}
              onCancel={() => setPending(null)}
            />
          ) : (
            <>
              <button
                onClick={() => act(result.primary)}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground active:scale-[0.98]"
              >
                → {result.primary.label}
              </button>
              {result.lighten && (
                <button
                  type="button"
                  onClick={() => setPending({ kind: "lighten", tasks: result.lighten! })}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-border/70 bg-card px-4 text-sm font-semibold text-foreground"
                >
                  Alléger ma journée
                </button>
              )}
              {result.others.length > 0 && !more && (
                <button onClick={() => setMore(true)} className="w-full text-center text-xs font-medium text-muted-foreground underline-offset-4 hover:underline">
                  Voir d'autres options
                </button>
              )}
              {more && (
                <div className="space-y-2">
                  {result.others.map((o) => (
                    <button key={o.label} onClick={() => act(o)} className="flex min-h-[44px] w-full items-center justify-between rounded-full border border-border/70 bg-card px-4 text-left text-sm text-foreground">
                      {o.label} <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <button onClick={reset} className="w-full text-center text-xs text-muted-foreground">Décrire autre chose</button>
        </div>
      )}
    </div>
  );
};

export default HelpNowBlock;
