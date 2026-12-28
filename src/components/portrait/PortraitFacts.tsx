import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, EyeOff, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePortrait } from "@/hooks/usePortrait";
import { buildPortraitFacts, type Origin, type SectionId } from "@/lib/personalContext";
import {
  applyPortraitPrefs, buildPortraitLeads, correctItem, hideItem, showItem,
  type PortraitPrefs, type ShownItem,
} from "@/lib/portrait";
import { SPACES } from "@/lib/spaces";

const SECTIONS: { id: SectionId; title: string; empty: string }[] = [
  { id: "resources", title: "Mes ressources", empty: "Tes réussites et ce qui t'aide apparaîtront ici quand tu les noteras." },
  { id: "functioning", title: "Mon fonctionnement", empty: "Tes préférences d'organisation et ton rythme apparaîtront ici." },
  { id: "evolutions", title: "Mes évolutions", empty: "Les changements apparaîtront au fil de tes notes." },
  { id: "needs", title: "Mes besoins actuels", empty: "Rien de noté pour le moment." },
];

const ORIGIN_LABEL: Record<Origin, string> = { declare: "Tu l'as indiqué", releve: "Relevé dans tes notes" };

type Update = (change: (p: PortraitPrefs) => PortraitPrefs) => Promise<unknown>;

const Item = ({ item, update, saving }: { item: ShownItem; update: Update; saving: boolean }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const source = item.original ?? item.text;
  // L'erreur est annoncée par usePortrait : la saisie reste ouverte pour réessayer.
  const save = (text: string) =>
    update((p) => correctItem(p, item.key, text, source)).then(() => setDraft(null), () => undefined);

  if (draft !== null) {
    return (
      <li>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save(draft);
          }}
          className="space-y-2"
        >
          <Input
            aria-label={`Ta correction pour : ${source}`}
            value={draft}
            maxLength={200}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={saving || !draft.trim()}>Enregistrer</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>Annuler</Button>
            {item.original !== undefined && (
              <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => void save("")}>
                Revenir au texte d'origine
              </Button>
            )}
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-start gap-1">
      <div className="min-w-0 flex-1 py-2">
        <p className="break-words text-sm leading-relaxed text-foreground">{item.text}</p>
        {item.original !== undefined && (
          <p className="mt-0.5 break-words text-xs text-muted-foreground">
            Corrigé par toi{item.changed ? ` · tes notes disent maintenant : « ${item.original} »` : ""}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label={`Corriger : ${item.text}`}
        title="Corriger"
        onClick={() => setDraft(item.text)}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label={`Masquer : ${item.text}`}
        title="Masquer"
        disabled={saving}
        onClick={() => void update((p) => hideItem(p, item.key)).catch(() => undefined)}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted disabled:opacity-50"
      >
        <EyeOff className="h-4 w-4" />
      </button>
    </li>
  );
};

/** Le portrait : ce qu'elle a indiqué, ce qui est relevé dans ses notes, puis des pistes. */
const PortraitFacts = () => {
  const { data, prefs, isPending, isError, refetch, update, saving } = usePortrait();

  if (isError && !data) {
    return (
      <p role="alert" className="rounded-2xl border border-border/70 bg-card p-5 text-sm text-muted-foreground">
        Je n'ai pas pu relire tes notes.{" "}
        <button type="button" onClick={() => void refetch()} className="font-medium text-foreground underline underline-offset-2">
          Réessayer
        </button>
      </p>
    );
  }
  if (isPending || !data) return <p role="status" className="text-sm text-muted-foreground">Chargement…</p>;

  const facts = buildPortraitFacts(data);
  const { sections, hidden } = applyPortraitPrefs(facts, prefs);
  const leads = buildPortraitLeads(data, sections, prefs);
  const hiddenSpaces = SPACES.filter((s) => !data.activeSpaces.includes(s.id)).map((s) => s.label);
  // Les pistes écartées se réaffichent au même endroit que les autres informations.
  const hiddenLeads = prefs.hidden.filter((k) => k.startsWith("lead:"));
  const hiddenCount = hidden.length + hiddenLeads.length;

  return (
    <div className="space-y-4">
      {isError && (
        <p role="alert" className="text-sm text-muted-foreground">
          La mise à jour a échoué : ce portrait date de ta dernière lecture.{" "}
          <button type="button" onClick={() => void refetch()} className="font-medium underline">Réessayer</button>
        </p>
      )}
      {hiddenSpaces.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Espaces masqués ({hiddenSpaces.join(", ")}) : ce qu'ils contiennent n'est pas utilisé ici.{" "}
          <Link to="/mes-espaces" className="font-medium text-foreground underline underline-offset-2">Mes espaces</Link>
        </p>
      )}

      {facts.isEmpty ? (
        <p className="rounded-2xl border border-dashed border-border bg-card/50 p-5 text-sm leading-relaxed text-muted-foreground">
          Rien n'est encore noté, et rien n'est attendu. Ton portrait se remplira avec ce que tu choisis d'écrire ou de cocher.
        </p>
      ) : (
        <>
          {SECTIONS.map(({ id, title, empty }) => (
            <section key={id} aria-labelledby={`portrait-${id}`} className="rounded-2xl border border-border/70 bg-card p-5">
              <h2 id={`portrait-${id}`} className="text-base font-semibold text-foreground">{title}</h2>
              {!sections[id].length && <p className="mt-2 text-sm text-muted-foreground">{empty}</p>}
              {sections[id].map((g) => (
                <div key={g.heading} className="mt-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">{g.heading}</h3>
                      <p className="text-xs text-muted-foreground">{ORIGIN_LABEL[g.origin]}</p>
                    </div>
                    {g.to && (
                      <Link to={g.to} aria-label={`Ouvrir : ${g.heading}`} className="-m-2 shrink-0 p-2 text-muted-foreground">
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                  <ul className="mt-1">
                    {g.items.map((item) => (
                      <Item key={item.key} item={item} update={update} saving={saving} />
                    ))}
                  </ul>
                </div>
              ))}
              {id === "evolutions" && (
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-primary-dark">
                  <Link to="/frise-evolution" className="underline underline-offset-4">Ma frise</Link>
                  <Link to="/moi/badges" className="underline underline-offset-4">Mes petits moments</Link>
                </div>
              )}
            </section>
          ))}

          <section aria-labelledby="portrait-leads" className="rounded-2xl border border-primary/25 bg-card p-5">
            <h2 id="portrait-leads" className="text-base font-semibold text-foreground">Mes prochaines pistes</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Suggestions de Nanãh à partir de tes notes, sans intelligence artificielle. À toi de choisir.
            </p>
            {!leads.length && <p className="mt-3 text-sm text-muted-foreground">Aucune piste pour le moment.</p>}
            <ul className="mt-2 divide-y divide-border/70">
              {leads.map((lead) => (
                <li key={lead.key} className="py-3">
                  <p className="break-words text-sm font-medium text-foreground">{lead.text}</p>
                  <p className="mt-0.5 break-words text-xs text-muted-foreground">Pourquoi : {lead.why}</p>
                  <div className="mt-2 flex items-center gap-4 text-sm">
                    <Link to={lead.to} aria-label={`Y aller : ${lead.text}`} className="py-1 font-medium text-primary-dark underline underline-offset-4">
                      Y aller
                    </Link>
                    <button
                      type="button"
                      aria-label={`Pas pour moi : ${lead.text}`}
                      disabled={saving}
                      onClick={() => void update((p) => hideItem(p, lead.key)).catch(() => undefined)}
                      className="py-1 text-muted-foreground disabled:opacity-50"
                    >
                      Pas pour moi
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {hiddenCount > 0 && (
        <details className="rounded-2xl border border-border/70 bg-card p-5">
          <summary className="cursor-pointer text-sm font-semibold text-foreground">Informations masquées ({hiddenCount})</summary>
          <ul className="mt-2">
            {hidden.map((item) => (
              <li key={item.key} className="flex items-center justify-between gap-3">
                <span className="min-w-0 break-words text-sm text-muted-foreground">{item.text}</span>
                <Button
                  type="button" variant="ghost" size="sm" disabled={saving}
                  aria-label={`Réafficher : ${item.text}`}
                  onClick={() => void update((p) => showItem(p, item.key)).catch(() => undefined)}
                >
                  Réafficher
                </Button>
              </li>
            ))}
          </ul>
          {hiddenLeads.length > 0 && (
            <Button
              type="button" variant="ghost" size="sm" disabled={saving} className="mt-1 px-0"
              onClick={() => void update((p) => hiddenLeads.reduce(showItem, p)).catch(() => undefined)}
            >
              Réafficher les pistes écartées ({hiddenLeads.length})
            </Button>
          )}
        </details>
      )}
    </div>
  );
};

export default PortraitFacts;
