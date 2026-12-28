import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Loader2, Lock, Pause, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Textarea } from "@/components/ui/textarea";
import { useAutosavedAnswers } from "@/hooks/useAutosavedAnswers";
import type { ReviewSaveStatus } from "@/lib/reviewSaveQueue";
import {
  STATUS_LABEL, cleanAnswers, parseDayParam, parseWeekParam, statusAfterEdit,
  type ParcoursAnswers, type ParcoursStatus,
} from "@/lib/parcours";
import { IDS_BILAN, IDS_CARNET, IDS_JOUR, IDS_TRACE, ID_EXERCICE, ID_PRATIQUE, PARCOURS_VERSION, type ParcoursChamp } from "@/data/parcoursJours";
import { intentionDuJour, trouverJour, useParcoursContent } from "@/lib/parcoursContent";

const STATUSES: ParcoursStatus[] = ["not_started", "in_progress", "done", "paused"];
const asStatus = (v: unknown): ParcoursStatus => (STATUSES.includes(v as ParcoursStatus) ? (v as ParcoursStatus) : "not_started");

const SaveLine = ({ status, onRetry }: { status: ReviewSaveStatus; onRetry: () => void }) => (
  <p className="min-h-[20px] text-xs text-muted-foreground" role="status" aria-live="polite">
    {(status === "pending" || status === "saving") && (
      <span className="inline-flex items-center gap-1.5"><Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Enregistrement…</span>
    )}
    {status === "saved" && (
      <span className="inline-flex items-center gap-1.5"><Check className="h-3 w-3" aria-hidden="true" /> Enregistré</span>
    )}
    {status === "error" && (
      <span className="text-destructive">
        Pas encore enregistré.{" "}
        <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2">Réessayer</button>
      </span>
    )}
  </p>
);

const Field = ({ champ, value, onChange, rows = 3 }: { champ: ParcoursChamp; value: string; onChange: (v: string) => void; rows?: number }) => (
  <label className="block">
    <span className="text-sm font-medium text-foreground">{champ.label}</span>
    <Textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rows={rows}
      maxLength={4000}
      className="mt-1.5 rounded-2xl bg-card text-[15px]"
    />
  </label>
);

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="nanah-card rounded-3xl border border-border/60 bg-card p-5">
    <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{title}</h2>
    <div className="mt-2 space-y-3">{children}</div>
  </section>
);

const Shell = ({ eyebrow, title, intro, onBack, children }: { eyebrow: string; title: string; intro?: string; onBack: () => void; children: ReactNode }) => (
  <main className="mx-auto min-h-screen max-w-lg px-5 pb-32 pt-4">
    <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Mon parcours
    </button>
    <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{eyebrow}</p>
    <h1 className="mt-1 text-foreground">{title}</h1>
    {intro && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{intro}</p>}
    <div className="mt-5 space-y-4">{children}</div>
    <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Tout est facultatif et tes réponses restent privées : elles ne sont jamais partagées avec tes proches. Ce parcours ne pose aucun diagnostic et ne remplace pas un accompagnement professionnel.
    </p>
  </main>
);

const Unknown = () => (
  <main className="mx-auto max-w-lg px-5 py-16 text-center">
    <p className="text-foreground">Cette fiche n'existe pas dans le parcours.</p>
    <Link to="/avancer" className="mt-3 inline-block text-sm font-medium text-primary-dark underline underline-offset-4">Revenir à mon parcours</Link>
  </main>
);

const LoadState = ({ loading, onRetry }: { loading: boolean; onRetry: () => void }) =>
  loading ? (
    <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Chargement de ta fiche…</p>
  ) : (
    <p className="text-sm text-destructive">
      Ta fiche n'a pas pu être chargée.{" "}
      <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2">Réessayer</button>
    </p>
  );

type DaySnapshot = { answers: ParcoursAnswers; status: ParcoursStatus };

/** Une fiche quotidienne : exercice, carnet, mise en pratique, trace. */
export function ParcoursJourPage() {
  const { jour: param } = useParams();
  const jour = parseDayParam(param);
  const content = useParcoursContent();
  const fiche = jour && content.data ? trouverJour(content.data.jours, jour) : null;
  const { user } = useAuth();
  const uid = user?.id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const opened = useRef<string | null>(null);

  const query = useQuery({
    queryKey: ["parcours-day", uid, jour],
    enabled: !!uid && !!fiche,
    queryFn: async (): Promise<DaySnapshot> => {
      const { data, error } = await supabase.from("parcours_day_entries")
        .select("status,answers").eq("user_id", uid!).eq("day_number", jour!).maybeSingle();
      if (error) throw error;
      return { answers: cleanAnswers(data?.answers, IDS_JOUR), status: asStatus(data?.status) };
    },
  });

  // Mémorise la dernière fiche consultée, sans changer son état ni ses réponses.
  useEffect(() => {
    const key = `${uid}:${jour}`;
    if (!uid || !fiche || !query.isSuccess || opened.current === key) return;
    opened.current = key;
    void supabase.from("parcours_day_entries")
      .upsert({ user_id: uid, day_number: jour!, last_opened_at: new Date().toISOString() }, { onConflict: "user_id,day_number" })
      .then(({ error }) => { if (!error) void queryClient.invalidateQueries({ queryKey: ["parcours-entries", uid] }); });
  }, [uid, jour, fiche, query.isSuccess, queryClient]);

  const persist = useCallback(async (s: DaySnapshot) => {
    if (!uid || !jour) throw new Error("not_ready");
    const { error } = await supabase.from("parcours_day_entries").upsert({
      user_id: uid, day_number: jour, programme_version: PARCOURS_VERSION,
      answers: cleanAnswers(s.answers, IDS_JOUR), status: s.status,
      last_opened_at: new Date().toISOString(),
    }, { onConflict: "user_id,day_number" });
    if (error) throw error;
    void queryClient.invalidateQueries({ queryKey: ["parcours-entries", uid] });
  }, [uid, jour, queryClient]);

  const sheet = useAutosavedAnswers<DaySnapshot>({ initial: query.data, persist, resetKey: `${uid}:${jour}` });

  const leave = useCallback(async (to: string) => {
    try { await sheet.flush(); } catch { return; }
    navigate(to);
  }, [sheet, navigate]);

  if (!jour) return <Unknown />;
  if (!content.data) {
    return (
      <Shell eyebrow={`Jour ${jour}`} title="Ma fiche" onBack={() => navigate("/avancer")}>
        <LoadState loading={content.isLoading} onRetry={() => void content.refetch()} />
      </Shell>
    );
  }
  if (!fiche) return <Unknown />;
  const { textes } = content.data;
  const champ = (id: string): ParcoursChamp => ({ id, label: textes.labels[id] });
  const semaine = content.data.semaines.find((s) => s.numero === fiche.semaine);
  const v = sheet.value;
  const set = (id: string, text: string) => v && sheet.update({ answers: { ...v.answers, [id]: text }, status: statusAfterEdit(v.status) });
  const setStatus = (status: ParcoursStatus) => v && sheet.update({ ...v, status }, true);
  const dernierDeLaSemaine = jour % 7 === 0;

  return (
    <Shell
      eyebrow={`Semaine ${fiche.semaine}${semaine ? ` · ${semaine.titre}` : ""} · Jour ${jour}`}
      title={fiche.titre}
      intro={intentionDuJour(textes.intention, fiche.titre)}
      onBack={() => void leave("/avancer")}
    >
      {!v ? (
        <LoadState loading={query.isLoading} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-foreground">{STATUS_LABEL[v.status]}</span>
            <SaveLine status={sheet.status} onRetry={() => void sheet.flush().catch(() => undefined)} />
          </div>

          <Block title="Exercice guidé">
            <p className="text-base font-semibold text-foreground">{fiche.exercice}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{textes.consigne}</p>
            <Field champ={champ(ID_EXERCICE)} value={v.answers[ID_EXERCICE] ?? ""} onChange={(t) => set(ID_EXERCICE, t)} rows={5} />
          </Block>

          <Block title="Questions du carnet">
            {IDS_CARNET.map(champ).map((c) => (
              <Field key={c.id} champ={c} value={v.answers[c.id] ?? ""} onChange={(t) => set(c.id, t)} />
            ))}
          </Block>

          <Block title="Mise en pratique">
            <p className="text-sm leading-relaxed text-muted-foreground">{textes.pratique}</p>
            <Field champ={champ(ID_PRATIQUE)} value={v.answers[ID_PRATIQUE] ?? ""} onChange={(t) => set(ID_PRATIQUE, t)} rows={2} />
          </Block>

          <Block title="Trace à conserver">
            {IDS_TRACE.map(champ).map((c) => (
              <Field key={c.id} champ={c} value={v.answers[c.id] ?? ""} onChange={(t) => set(c.id, t)} rows={2} />
            ))}
          </Block>

          <div className="flex flex-wrap gap-2">
            {v.status !== "done" ? (
              <button type="button" onClick={() => setStatus("done")} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
                <Check className="h-4 w-4" aria-hidden="true" /> Marquer comme terminée
              </button>
            ) : (
              <button type="button" onClick={() => setStatus("in_progress")} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border px-5 text-sm font-medium text-foreground">
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Rouvrir la fiche
              </button>
            )}
            {v.status !== "paused" && v.status !== "done" && (
              <button type="button" onClick={() => setStatus("paused")} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border px-5 text-sm font-medium text-foreground">
                <Pause className="h-4 w-4" aria-hidden="true" /> Mettre en pause
              </button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Tu peux terminer une fiche sans tout remplir, ou la laisser de côté : rien n'est attendu de toi.</p>

          <nav aria-label="Autres fiches" className="flex items-center justify-between gap-3 pt-2 text-sm">
            {jour > 1 ? (
              <button type="button" onClick={() => void leave(`/avancer/parcours/jour/${jour - 1}`)} className="font-medium text-primary-dark underline underline-offset-4">← Jour {jour - 1}</button>
            ) : <span />}
            {dernierDeLaSemaine ? (
              <button type="button" onClick={() => void leave(`/avancer/parcours/semaine/${fiche.semaine}/bilan`)} className="font-medium text-primary-dark underline underline-offset-4">Bilan de la semaine →</button>
            ) : (
              <button type="button" onClick={() => void leave(`/avancer/parcours/jour/${jour + 1}`)} className="font-medium text-primary-dark underline underline-offset-4">Jour {jour + 1} →</button>
            )}
          </nav>
        </>
      )}
    </Shell>
  );
}

/** Le bilan d'une semaine : cinq réponses libres, toutes facultatives. */
export function ParcoursBilanPage() {
  const { semaine: param } = useParams();
  const numero = parseWeekParam(param);
  const content = useParcoursContent();
  const semaine = content.data?.semaines.find((s) => s.numero === numero);
  const { user } = useAuth();
  const uid = user?.id;
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["parcours-review", uid, numero],
    enabled: !!uid && !!numero,
    queryFn: async (): Promise<ParcoursAnswers> => {
      const { data, error } = await supabase.from("parcours_week_reviews")
        .select("answers").eq("user_id", uid!).eq("week_number", numero!).maybeSingle();
      if (error) throw error;
      return cleanAnswers(data?.answers, IDS_BILAN);
    },
  });

  const persist = useCallback(async (answers: ParcoursAnswers) => {
    if (!uid || !numero) throw new Error("not_ready");
    const { error } = await supabase.from("parcours_week_reviews").upsert({
      user_id: uid, week_number: numero, programme_version: PARCOURS_VERSION,
      answers: cleanAnswers(answers, IDS_BILAN),
    }, { onConflict: "user_id,week_number" });
    if (error) throw error;
  }, [uid, numero]);

  const sheet = useAutosavedAnswers<ParcoursAnswers>({ initial: query.data, persist, resetKey: `${uid}:bilan:${numero}` });

  const leave = useCallback(async (to: string) => {
    try { await sheet.flush(); } catch { return; }
    navigate(to);
  }, [sheet, navigate]);

  if (!numero) return <Unknown />;
  if (!content.data) {
    return (
      <Shell eyebrow={`Semaine ${numero}`} title="Mon bilan de la semaine" onBack={() => navigate("/avancer")}>
        <LoadState loading={content.isLoading} onRetry={() => void content.refetch()} />
      </Shell>
    );
  }
  if (!semaine) return <Unknown />;
  const v = sheet.value;

  return (
    <Shell
      eyebrow={`Semaine ${numero} · ${semaine.titre}`}
      title="Mon bilan de la semaine"
      intro="Quelques mots pour garder une trace. Tu peux n'en remplir qu'un, ou y revenir plus tard."
      onBack={() => void leave("/avancer")}
    >
      {!v ? (
        <LoadState loading={query.isLoading} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <SaveLine status={sheet.status} onRetry={() => void sheet.flush().catch(() => undefined)} />
          <Block title="Bilan hebdomadaire">
            {IDS_BILAN.map((id) => ({ id, label: content.data.textes.labels[id] })).map((c) => (
              <Field key={c.id} champ={c} value={v[c.id] ?? ""} onChange={(t) => sheet.update({ ...v, [c.id]: t })} />
            ))}
          </Block>
          {numero < 8 && (
            <div className="pt-2 text-right text-sm">
              <button type="button" onClick={() => void leave(`/avancer/parcours/jour/${numero * 7 + 1}`)} className="font-medium text-primary-dark underline underline-offset-4">
                Semaine {numero + 1} · Jour {numero * 7 + 1} →
              </button>
            </div>
          )}
        </>
      )}
    </Shell>
  );
}
