import { Link } from "react-router-dom";
import { ChevronDown, ExternalLink, Phone, Star } from "lucide-react";
import type { Fiche, ThemeId } from "@/data/fiches";

const DEMARCHE_THEME: Record<ThemeId, string> = { neuro: "sante", droits: "administratif", sante: "sante", securite: "autre" };

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

type Props = { fiche: Fiche; open: boolean; saved: boolean; onToggle: () => void; onSave?: () => void };

export default function FicheCard({ fiche, open, saved, onToggle, onSave }: Props) {
  let step = 0;
  const heading = (label: string) => (
    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{++step}. {label}</h3>
  );

  return (
    <article id={fiche.id} className="rounded-[20px] border border-border/70 bg-card">
      <div className="flex items-start gap-1 py-2 pl-4 pr-2">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">{fiche.title}</span>
            {fiche.short && <span className="mt-0.5 block text-xs text-muted-foreground">{fiche.short}</span>}
          </span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        {onSave && (
          <button type="button" onClick={onSave} aria-pressed={saved} aria-label={`Enregistrer : ${fiche.title}`} className="flex h-11 w-11 shrink-0 items-center justify-center">
            <Star className={`h-4 w-4 ${saved ? "fill-primary text-primary" : "text-muted-foreground"}`} />
          </button>
        )}
      </div>

      {open && (
        <div className="space-y-4 border-t border-border/60 px-4 py-4">
          {fiche.summary && (
            <section>
              {heading("Comprendre")}
              <p className="mt-1.5 text-[15px] leading-relaxed text-foreground">{fiche.summary}</p>
            </section>
          )}
          <section>
            {heading("Contacter ou vérifier")}
            <ul className="mt-1.5 space-y-2">
              {fiche.links.map((l) => (
                <li key={l.label} className="rounded-2xl bg-secondary/40 p-3">
                  {l.label !== fiche.title && <p className="text-sm font-medium text-foreground">{l.label}</p>}
                  {l.desc && <p className="mt-0.5 text-xs text-muted-foreground">{l.desc}</p>}
                  <div className="mt-1 flex flex-wrap gap-x-4">
                    {l.phone && (
                      <a href={`tel:${l.phone.replace(/\s/g, "")}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary-dark">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />{l.phone}
                      </a>
                    )}
                    {l.url && (
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 break-all text-sm font-medium text-primary-dark">
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />Source : {host(l.url)}
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section>
            {heading("Avancer, si tu veux")}
            <Link
              to={`/ressources/demarches?titre=${encodeURIComponent(fiche.title)}&theme=${DEMARCHE_THEME[fiche.theme]}`}
              className="mt-1.5 inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold text-foreground"
            >
              Préparer une démarche
            </Link>
          </section>
        </div>
      )}
    </article>
  );
}
