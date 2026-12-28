import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, Pause } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PARCOURS_SOUS_TITRE, PARCOURS_TITRE } from "@/data/parcoursSemaines";
import { joursDeLaSemaine, trouverJour, useParcoursContent } from "@/lib/parcoursContent";
import { STATUS_LABEL, resumeDay, type ParcoursStatus } from "@/lib/parcours";

/** Les huit semaines et leurs 56 fiches ; l'état affiché vient des fiches réellement enregistrées. */
const ParcoursPersonnel = () => {
  const { user } = useAuth();
  const uid = user?.id;
  const content = useParcoursContent();
  const entries = useQuery({
    queryKey: ["parcours-entries", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from("parcours_day_entries")
        .select("day_number,status,last_opened_at").eq("user_id", uid!).order("day_number").limit(56);
      if (error) throw error;
      return data ?? [];
    },
  });
  const statusOf = (jour: number) => (entries.data?.find((e) => e.day_number === jour)?.status ?? "not_started") as ParcoursStatus;
  const jours = content.data?.jours ?? [];
  const reprise = entries.data ? trouverJour(jours, resumeDay(entries.data) ?? 0) : null;

  return (
  <section aria-labelledby="parcours-titre" className="mx-auto max-w-lg px-5 pb-2 pt-2">
    <div className="nanah-card rounded-3xl border border-border/60 p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        Mon parcours personnel
      </p>
      <h2 id="parcours-titre" className="mt-1 text-xl font-semibold text-foreground">
        {PARCOURS_TITRE}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{PARCOURS_SOUS_TITRE}</p>
      <p className="mt-3 inline-block rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-foreground">
        Parcours flexible · à ton rythme, sans pression
      </p>

      {entries.isError ? (
        <p className="mt-4 text-sm text-destructive">Ta progression n'a pas pu être chargée. Tes fiches restent accessibles ci-dessous.</p>
      ) : entries.isSuccess && content.data && (
        <Link
          to={`/avancer/parcours/jour/${reprise?.jour ?? 1}`}
          className="mt-4 flex min-h-[48px] items-center justify-center rounded-full bg-primary px-5 text-center text-sm font-semibold text-primary-foreground"
        >
          {reprise ? `Reprendre · Jour ${reprise.jour} — ${reprise.titre}` : "Commencer par le jour 1"}
        </Link>
      )}

      {content.isLoading && <p className="mt-4 text-sm text-muted-foreground">Chargement du programme…</p>}
      {content.isError && (
        <p className="mt-4 text-sm text-destructive">
          Le programme n'a pas pu être chargé.{" "}
          <button type="button" onClick={() => void content.refetch()} className="font-medium underline underline-offset-2">Réessayer</button>
        </p>
      )}

      <Accordion type="single" collapsible className="mt-3">
        {content.data?.semaines.map((semaine) => (
          <AccordionItem key={semaine.numero} value={`semaine-${semaine.numero}`} className="border-border/50 last:border-b-0">
            <AccordionTrigger className="gap-3 py-3 text-left hover:no-underline">
              <span className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-foreground">
                  {semaine.numero}
                </span>
                <span>
                  <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Semaine {semaine.numero}
                  </span>
                  <span className="block text-sm font-semibold text-foreground">{semaine.titre}</span>
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="pl-11 text-sm leading-relaxed">
              <p className="text-foreground">{semaine.intention}</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
                {semaine.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <p className="mt-3 rounded-2xl bg-secondary/60 px-3 py-2 text-foreground">
                <span className="font-semibold">Ce que j’en garde : </span>
                {semaine.resultat}
              </p>
              <ul className="mt-3 space-y-1">
                {joursDeLaSemaine(jours, semaine.numero).map((j) => {
                  const st = statusOf(j.jour);
                  return (
                    <li key={j.jour}>
                      <Link to={`/avancer/parcours/jour/${j.jour}`} className="flex items-center gap-2.5 rounded-xl px-2 py-2 text-foreground hover:bg-secondary/50">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            st === "done" ? "border-primary bg-primary text-primary-foreground" : st === "in_progress" ? "border-primary bg-primary/20" : "border-border"
                          }`}
                          aria-hidden="true"
                        >
                          {st === "done" && <Check className="h-3 w-3" />}
                          {st === "paused" && <Pause className="h-2.5 w-2.5 text-muted-foreground" />}
                        </span>
                        <span className="flex-1">
                          <span className="text-muted-foreground">Jour {j.jour} · </span>
                          {j.titre}
                        </span>
                        {st !== "not_started" && <span className="sr-only">{STATUS_LABEL[st]}</span>}
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <Link to={`/avancer/parcours/semaine/${semaine.numero}/bilan`} className="block rounded-xl px-2 py-2 font-medium text-primary-dark underline underline-offset-4">
                    Mon bilan de la semaine
                  </Link>
                </li>
              </ul>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Tu peux prendre trois semaines pour une semaine, faire une pause et reprendre où tu veux. Chaque fiche s’ouvre dans l’ordre que tu choisis, et tes réponses restent privées.
      </p>
    </div>
  </section>
  );
};

export default ParcoursPersonnel;
