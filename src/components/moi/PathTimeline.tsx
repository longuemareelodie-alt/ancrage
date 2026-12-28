import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { buildPath, fetchPathData } from "@/lib/personalContext";

/** Ce qui a réellement été noté, mois par mois : partagé par « Mon chemin » et la frise. */
const PathTimeline = ({ progressOnly = false }: { progressOnly?: boolean }) => {
  const { user } = useAuth();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["path", user?.id],
    enabled: !!user,
    refetchOnMount: "always",
    queryFn: () => fetchPathData(user!.id),
  });
  const months = data ? buildPath(data, { progressOnly }) : [];

  return (
    <section aria-labelledby="path-title" className="rounded-[20px] border border-border/70 bg-card px-5 py-5">
      <h2 id="path-title" className="text-base font-semibold text-foreground">
        {progressOnly ? "Mes progrès notés" : "Ma chronologie"}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Ce que tu as noté ces douze derniers mois. Des faits, sans analyse ni jugement.
      </p>
      {isError && (
        <p role="alert" className="mt-3 text-sm text-muted-foreground">
          Je n'ai pas pu relire ton chemin.{" "}
          <button type="button" onClick={() => void refetch()} className="font-medium text-foreground underline">
            Réessayer
          </button>
        </p>
      )}
      {!isError && isPending && <p role="status" className="mt-3 text-sm text-muted-foreground">Chargement…</p>}
      {data && !months.length && (
        <p className="mt-3 text-sm text-muted-foreground">Rien de noté pour le moment, et rien n'est attendu.</p>
      )}
      {months.map((month) => (
        <div key={month.key} className="mt-4 border-l-2 border-primary/30 pl-4">
          <h3 className="text-sm font-semibold capitalize text-foreground">{month.label}</h3>
          <ul className="mt-1 space-y-1">
            {month.lines.map((line, i) => (
              <li key={`${i}-${line}`} className="break-words text-sm leading-relaxed text-foreground/85">{line}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
};

export default PathTimeline;
