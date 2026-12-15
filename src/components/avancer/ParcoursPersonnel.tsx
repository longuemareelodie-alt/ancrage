import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PARCOURS_SEMAINES, PARCOURS_SOUS_TITRE, PARCOURS_TITRE } from "@/data/parcoursSemaines";

/** Affichage seul de la trame des huit semaines : aucune progression n'est encore enregistrée. */
const ParcoursPersonnel = () => (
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

      <Accordion type="single" collapsible className="mt-3">
        {PARCOURS_SEMAINES.map((semaine) => (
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
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Tu peux prendre trois semaines pour une semaine, faire une pause et reprendre où tu veux. Les exercices arrivent bientôt.
      </p>
    </div>
  </section>
);

export default ParcoursPersonnel;
