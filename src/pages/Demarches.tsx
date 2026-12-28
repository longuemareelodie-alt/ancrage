import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import HubShell from "@/components/hub/HubShell";
import DemarcheCard from "@/components/ressources/DemarcheCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDemarches } from "@/hooks/useDemarches";
import { DEMARCHE_THEMES, addDemarche, nextStep, sortDone, sortOpen, type Demarche } from "@/lib/demarches";

const Demarches = () => {
  const [params] = useSearchParams();
  const { data, isLoading, isError, refetch, run } = useDemarches();
  const [title, setTitle] = useState(params.get("titre")?.slice(0, 120) ?? "");
  const [theme, setTheme] = useState<string>(DEMARCHE_THEMES.find((t) => t.id === params.get("theme"))?.id ?? "administratif");
  const [openId, setOpenId] = useState<string | null>(params.get("ouvrir"));
  const [tab, setTab] = useState<"open" | "done" | null>(null);
  const [adding, setAdding] = useState(false);

  const open = data ? sortOpen(data.demarches, data.tasks) : [];
  const done = data ? sortDone(data.demarches) : [];
  // Un lien vers une démarche terminée ouvre directement le bon onglet.
  const shown = tab ?? (done.some((d) => d.id === openId) ? "done" : "open");
  const suggestion = open.find((d) => nextStep(d));

  const add = async () => {
    if (!title.trim() || adding) return;
    setAdding(true);
    let id: string | null = null;
    const ok = await run(async (uid) => { id = await addDemarche(uid, title, theme); });
    setAdding(false);
    if (!ok) return;
    setTitle("");
    setTab("open");
    setOpenId(id);
  };

  const cards = (list: Demarche[]) =>
    list.map((d) => (
      <DemarcheCard
        key={d.id}
        demarche={d}
        tasks={data!.tasks}
        remindersEnabled={data!.remindersEnabled}
        open={openId === d.id}
        onToggle={() => { setTab(shown); setOpenId(openId === d.id ? null : d.id); }}
        run={run}
      />
    ));

  return (
    <HubShell title="Mes démarches" subtitle="Une chose à la fois, à ton rythme. Elles restent privées.">
      <Link to="/ressources" className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Ressources
      </Link>

      {isError ? (
        <div role="alert" className="rounded-[20px] border border-destructive/30 bg-card p-4 text-sm">
          Tes démarches ne se chargent pas. <button type="button" onClick={() => void refetch()} className="min-h-9 font-semibold underline">Réessayer</button>
        </div>
      ) : isLoading || !data ? (
        <p role="status" className="p-4 text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <>
          <form
            onSubmit={(e) => { e.preventDefault(); void add(); }}
            className="space-y-2 rounded-[20px] border border-border/70 bg-card p-4"
          >
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} aria-label="Nom de la démarche" placeholder="Ex. : renouveler ma carte d'identité" className="h-11 rounded-full bg-background" />
            <div className="flex gap-2">
              <select value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Thème" className="h-11 min-w-0 flex-1 rounded-full border border-border bg-background px-3 text-sm text-foreground">
                {DEMARCHE_THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
              <Button type="submit" disabled={!title.trim() || adding} className="h-11 rounded-full">Ajouter</Button>
            </div>
          </form>

          {suggestion && (
            <button
              type="button"
              onClick={() => { setTab("open"); setOpenId(suggestion.id); }}
              className="block w-full rounded-[20px] border border-primary/30 bg-primary/5 p-4 text-left"
            >
              <span className="block text-xs font-medium text-muted-foreground">Suggestion, d'après tes étapes et tes échéances</span>
              <span className="mt-1 block text-[15px] font-semibold text-foreground">{nextStep(suggestion)!.label}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{suggestion.title}</span>
            </button>
          )}

          <div className="flex gap-2">
            {([["open", `En cours (${open.length})`], ["done", `Terminées (${done.length})`]] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={shown === id} onClick={() => setTab(id)}
                className={`min-h-11 flex-1 rounded-full border text-sm font-medium ${shown === id ? "border-primary/40 bg-primary/10 text-foreground" : "border-border/70 bg-card text-muted-foreground"}`}>
                {label}
              </button>
            ))}
          </div>

          {cards(shown === "open" ? open : done)}
          {(shown === "open" ? open : done).length === 0 && (
            <p className="rounded-[20px] border border-dashed border-border p-5 text-sm text-muted-foreground">
              {shown === "open" ? "Aucune démarche en cours. Tu peux en noter une quand tu en as besoin." : "Les démarches terminées resteront ici."}
            </p>
          )}
        </>
      )}
    </HubShell>
  );
};

export default Demarches;
