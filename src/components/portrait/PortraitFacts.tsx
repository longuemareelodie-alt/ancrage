import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { buildPortraitFacts, fetchPortraitData, type FactGroup } from "@/lib/personalContext";

const Section = ({ title, groups }: { title: string; groups: FactGroup[] }) =>
  groups.length ? (
    <section className="rounded-2xl border border-border/70 bg-card p-5">
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {groups.map((g) => (
        <div key={g.heading} className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.heading}</p>
            {g.to && (
              <Link to={g.to} aria-label={`Ouvrir : ${g.heading}`} className="-m-2 shrink-0 p-2 text-muted-foreground">
                <ChevronRight className="h-4 w-4" />
              </Link>
            )}
          </div>
          <ul className="mt-1.5 space-y-1">
            {g.lines.map((line, i) => (
              <li key={`${i}-${line}`} className="break-words text-sm leading-relaxed text-foreground">{line}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  ) : null;

/** Les faits enregistrés, sans interprétation : ses mots, ses coches, ses choix. */
const PortraitFacts = () => {
  const { user } = useAuth();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["portrait-facts", user?.id],
    enabled: !!user,
    queryFn: async () => buildPortraitFacts(await fetchPortraitData(user!.id)),
  });

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Ce que tu as noté</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Des faits tirés de tes espaces, sans interprétation. Visible par toi seule.
        </p>
      </div>
      {isError ? (
        <p className="rounded-2xl border border-border/70 bg-card p-5 text-sm text-muted-foreground">
          Je n'ai pas pu relire tes notes.{" "}
          <button type="button" onClick={() => void refetch()} className="font-medium text-foreground underline underline-offset-2">
            Réessayer
          </button>
        </p>
      ) : isPending ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : data.isEmpty ? (
        <p className="rounded-2xl border border-dashed border-border bg-card/50 p-5 text-sm leading-relaxed text-muted-foreground">
          Rien n'est encore noté, et rien n'est attendu. Ton portrait se remplira avec ce que tu choisis d'écrire ou de cocher.
        </p>
      ) : (
        <>
          <Section title="Mes ressources et points forts" groups={data.resources} />
          <Section title="Ce qui évolue" groups={data.evolutions} />
          <Section title="Mes besoins et préférences" groups={data.needs} />
          {data.milestones.length > 0 && (
            <section className="rounded-2xl border border-border/70 bg-card p-5">
              <h3 className="text-base font-semibold text-foreground">Mes étapes importantes</h3>
              <ul className="mt-3 space-y-2">
                {data.milestones.map((m, i) => (
                  <li key={`${i}-${m.label}`} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 break-words text-foreground">{m.label}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {new Date(m.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-primary-dark">
                <Link to="/frise-evolution" className="underline underline-offset-4">Ma frise</Link>
                <Link to="/moi/badges" className="underline underline-offset-4">Mes petits moments</Link>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default PortraitFacts;
