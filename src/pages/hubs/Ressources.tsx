import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BookHeart, BookOpen, ClipboardList, Compass, PhoneCall, Search, Sparkles } from "lucide-react";
import HubShell from "@/components/hub/HubShell";
import HubCard from "@/components/hub/HubCard";
import FicheCard from "@/components/ressources/FicheCard";
import { FICHES, RUBRIQUES, THEMES, matches, searchFiches, type Fiche } from "@/data/fiches";
import { useDemarches } from "@/hooks/useDemarches";
import { nextStep, themeLabel, toggleSavedFiche } from "@/lib/demarches";
import { getFavorites } from "@/lib/activitiesFavorites";

const SAVED = "enregistrees";

const Ressources = () => {
  const [params, setParams] = useSearchParams();
  const target = FICHES.find((f) => f.id === params.get("fiche"));
  const filter = params.get("theme") ?? target?.theme ?? "tout";
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(target?.id ?? null);
  const { data, isError, refetch, run } = useDemarches();
  const saved = data?.saved ?? [];
  const demarches = data?.demarches ?? [];
  const openDemarches = demarches.filter((d) => !d.doneAt);
  const favoriteActivities = getFavorites().length;
  const searching = query.trim().length >= 2;

  useEffect(() => {
    if (target) document.getElementById(target.id)?.scrollIntoView({ block: "center" });
  }, [target]);

  const choose = (id: string) => {
    setQuery("");
    setOpenId(null);
    setParams(id === "tout" ? {} : { theme: id });
  };

  const fiches = (list: Fiche[]) =>
    list.map((f) => (
      <FicheCard
        key={f.id}
        fiche={f}
        open={openId === f.id}
        saved={saved.includes(f.id)}
        onToggle={() => setOpenId(openId === f.id ? null : f.id)}
        onSave={data ? () => void run((uid) => toggleSavedFiche(uid, f.id)) : undefined}
      />
    ));

  const note = (
    <p className="pt-1 text-xs leading-relaxed text-muted-foreground">
      Informations générales et liens. La date de mise à jour n'est pas renseignée : vérifie sur le site indiqué.
      Ces fiches ne remplacent pas un avis médical ou juridique.
    </p>
  );

  const chip = (id: string, label: string) => (
    <button
      key={id}
      type="button"
      aria-pressed={!searching && filter === id}
      onClick={() => choose(id)}
      className={`min-h-9 rounded-full border px-3.5 text-xs font-medium ${
        !searching && filter === id ? "border-primary/40 bg-primary/10 text-foreground" : "border-border/70 bg-card text-muted-foreground"
      }`}
    >
      {label}
    </button>
  );

  const found = searching ? searchFiches(query) : [];
  const foundRubrics = searching ? RUBRIQUES.filter((r) => matches(query, r.title, r.desc, r.keywords)) : [];
  const foundDemarches = searching
    ? demarches.filter((d) => matches(query, d.title, themeLabel(d.theme), ...d.steps.map((s) => s.label), ...d.documents.map((s) => s.label)))
    : [];
  const savedFiches = FICHES.filter((f) => saved.includes(f.id));

  return (
    <HubShell title="Ressources" subtitle="Comprendre, apprendre, trouver la bonne porte.">
      <label className="flex items-center gap-3 rounded-[20px] border border-border/70 bg-card px-4">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Chercher une ressource"
          placeholder="Chercher : autisme, CAF, urgence…"
          className="h-12 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
      </label>

      <div className="flex flex-wrap gap-2">
        {chip("tout", "Tout")}
        {chip(SAVED, saved.length ? `Enregistrées (${saved.length})` : "Enregistrées")}
        {THEMES.map((t) => chip(t.id, t.label))}
      </div>

      {isError && (
        <div role="alert" className="rounded-[20px] border border-destructive/30 bg-card p-4 text-sm">
          Tes fiches enregistrées et tes démarches ne se chargent pas.{" "}
          <button type="button" onClick={() => void refetch()} className="min-h-9 font-semibold underline">Réessayer</button>
        </div>
      )}

      {searching ? (
        <div className="space-y-3" aria-live="polite">
          {foundDemarches.map((d) => (
            <HubCard key={d.id} to={`/ressources/demarches?ouvrir=${d.id}`} icon={ClipboardList} title={d.title}
              desc={d.doneAt ? "Démarche terminée" : nextStep(d)?.label ?? "Démarche en cours"} />
          ))}
          {foundRubrics.map((r) => <HubCard key={r.to} to={r.to} icon={Compass} title={r.title} desc={r.desc} />)}
          {fiches(found)}
          {!found.length && !foundRubrics.length && !foundDemarches.length && (
            <p className="rounded-[20px] border border-dashed border-border p-5 text-sm text-muted-foreground">
              Rien trouvé. Essaie un mot plus court, ou choisis un thème.
            </p>
          )}
          {found.length > 0 && note}
        </div>
      ) : filter === SAVED ? (
        <div className="space-y-3">
          {fiches(savedFiches)}
          {data && !savedFiches.length && (
            <p className="rounded-[20px] border border-dashed border-border p-5 text-sm text-muted-foreground">
              Aucune fiche enregistrée. Touche l'étoile d'une fiche pour la retrouver ici.
            </p>
          )}
          {favoriteActivities > 0 && (
            <HubCard to="/lies-autrement/activites" icon={Sparkles} title="Mes activités favorites"
              desc={`Ouvre « Activités », puis « Mes favoris » (${favoriteActivities} sur cet appareil).`} />
          )}
          <HubCard to="/autonomie/mes-supports" icon={BookHeart} title="Mes créations" desc="Tes supports et leurs favoris." />
        </div>
      ) : filter !== "tout" ? (
        <div className="space-y-3">
          {fiches(FICHES.filter((f) => f.theme === filter))}
          {note}
        </div>
      ) : (
        <div className="space-y-3">
          <HubCard to="/ressources/demarches" icon={ClipboardList} title="Mes démarches"
            desc="Étapes, échéances et documents, à ton rythme."
            meta={openDemarches.length ? `${openDemarches.length} en cours` : undefined} />
          <HubCard to="/lies-autrement/ressources" icon={BookHeart} title="Neuroatypie" desc="TSA, TDAH, DYS, épilepsie… et les ressources françaises." />
          <HubCard to="/lies-autrement/lsf" icon={BookOpen} title="Langue des signes" desc="Premiers signes, thèmes et flashcards." />
          <HubCard to="/lies-autrement/activites" icon={Sparkles} title="Activités" desc="Idées adaptées par âge et par besoin." />
          <HubCard to="/sante/ressources" icon={PhoneCall} title="Annuaire utile" desc="Numéros et liens essentiels en France." />
        </div>
      )}
    </HubShell>
  );
};

export default Ressources;
