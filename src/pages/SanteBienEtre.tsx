import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import HubShell, { HubSection } from "@/components/hub/HubShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { BRAIN_STATES } from "@/hooks/usePulseState";
import { useWellbeing } from "@/hooks/useWellbeing";
import { buildWellbeingDays, SLEEP_LEVELS, validHours, wellbeingTrends, withSleep, type SleepEntry } from "@/lib/health";
import { dayKey, shiftDay } from "@/lib/organisation";

const chip = (active: boolean) =>
  `min-h-11 flex-1 rounded-full border px-2 text-sm font-semibold transition-colors disabled:opacity-50 ${
    active ? "border-foreground bg-foreground text-background" : "border-border bg-background text-foreground"
  }`;
const card = "rounded-3xl border border-border/70 bg-card p-4";
const dayName = (day: string) => format(parseISO(day), "EEEE d MMMM", { locale: fr });

/** Suivi facultatif : rien n'est demandé, rien n'est jugé. */
export default function SanteBienEtre() {
  const { user } = useAuth();
  const today = dayKey(new Date());
  const [day, setDay] = useState(today);
  const [hours, setHours] = useState<string | null>(null);
  const [shown, setShown] = useState(7);
  const { data, isError, refetch, savePrefs, saveEnergy } = useWellbeing(user?.id, today);

  const sleep: SleepEntry = data?.prefs.sleep[day] ?? {};
  const energy = data?.energy.find((e) => e.day === day)?.state;
  const feelings = [...new Set(data?.feelings.filter((f) => f.day === day).map((f) => f.label))];
  const history = data
    ? buildWellbeingDays({ today, sleep: data.prefs.sleep, energy: data.energy, feelings: data.feelings, habits: data.habits })
    : [];
  const trends = wellbeingTrends(history, today);
  const failed = () => toast.error("Je n'ai pas pu enregistrer. Réessaie dans un instant.");
  const saveSleep = (entry: SleepEntry) => savePrefs.mutate((p) => withSleep(p, day, entry), { onError: failed });

  const saveHours = () => {
    if (hours === null) return;
    const value = Number(hours.replace(",", "."));
    if (hours.trim() && !validHours(value)) return toast.error("Indique un nombre d'heures entre 0 et 24.");
    saveSleep({ ...sleep, hours: hours.trim() ? value : undefined });
    setHours(null);
  };

  return (
    <HubShell title="Mon bien-être" subtitle="Note ce que tu veux, quand tu veux. Rien n'est obligatoire.">
      <Link to="/sante" className="mb-1 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Santé
      </Link>

      {isError ? (
        <div role="alert" className={`${card} text-center`}>
          <p className="text-sm">Impossible de charger ton suivi.</p>
          <Button variant="outline" onClick={() => void refetch()} className="mt-3 rounded-full">Réessayer</Button>
        </div>
      ) : !data ? (
        <p role="status" className="py-8 text-center text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <Input type="date" aria-label="Jour à noter" max={today} min={shiftDay(today, -29)} value={day}
              onChange={(e) => { if (e.target.value && e.target.value <= today) { setDay(e.target.value); setHours(null); } }} className="rounded-full bg-card" />
            {day !== today && <Button variant="outline" onClick={() => { setDay(today); setHours(null); }} className="rounded-full">Aujourd'hui</Button>}
          </div>

          <section aria-label="Sommeil" className={card}>
            <h2 className="text-base font-semibold">Sommeil</h2>
            <p className="mb-3 text-xs text-muted-foreground">La nuit avant ce jour. Touche à nouveau pour retirer.</p>
            <div className="flex gap-2">
              {SLEEP_LEVELS.map((l) => (
                <button key={l.id} type="button" aria-pressed={sleep.quality === l.id} disabled={savePrefs.isPending}
                  onClick={() => saveSleep({ ...sleep, quality: sleep.quality === l.id ? undefined : l.id })} className={chip(sleep.quality === l.id)}>
                  {l.label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Input inputMode="decimal" aria-label="Heures de sommeil" placeholder="Heures (facultatif)"
                value={hours ?? (sleep.hours ? String(sleep.hours).replace(".", ",") : "")}
                onChange={(e) => setHours(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveHours()} className="rounded-full" />
              <Button variant="outline" disabled={hours === null || savePrefs.isPending} onClick={saveHours} className="rounded-full">OK</Button>
            </div>
          </section>

          <section aria-label="Énergie" className={card}>
            <h2 className="mb-3 text-base font-semibold">Énergie</h2>
            <div className="flex gap-1.5">
              {BRAIN_STATES.map((s) => (
                <button key={s.id} type="button" aria-pressed={energy === s.id} disabled={saveEnergy.isPending}
                  onClick={() => saveEnergy.mutate({ day, state: s.id }, { onError: failed })} className={chip(energy === s.id)}>
                  {s.label}
                </button>
              ))}
            </div>
            <Link to="/pulse/mon-rythme" className="mt-3 inline-block text-xs font-semibold underline">Voir mon rythme</Link>
          </section>

          {data.moi && (
            <section aria-label="Ressenti" className={card}>
              <h2 className="mb-1 text-base font-semibold">Ressenti</h2>
              <p className="text-sm text-muted-foreground">{feelings.length ? `Noté ce jour-là : ${feelings.join(", ")}` : "Rien de noté ce jour-là."}</p>
              <Link to="/moi/emotions" className="mt-3 inline-block text-xs font-semibold underline">Noter comment je me sens</Link>
            </section>
          )}

          <HubSection title="Mes évolutions" />
          <section aria-label="Mes évolutions" className={card}>
            {trends.length
              ? trends.map((t) => <p key={t.key} className="mb-1 text-sm">{t.text}</p>)
              : <p className="text-sm text-muted-foreground">Tes évolutions apparaîtront ici dès que tu auras noté quelque chose.</p>}
            {trends.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Ce sont des comptes de ce que tu as noté, pas un avis médical.</p>}
          </section>

          {data.moi && (
            <label className="flex items-center justify-between gap-3 px-1 py-2 text-sm">
              Afficher mes habitudes cochées à côté de ces journées
              <Switch checked={data.prefs.showHabits} disabled={savePrefs.isPending}
                onCheckedChange={(value) => savePrefs.mutate((p) => ({ ...p, showHabits: value }), { onError: failed })} />
            </label>
          )}

          <HubSection title="Historique sur 30 jours" />
          {history.length === 0 && <p className="px-1 text-sm text-muted-foreground">Rien de noté pour le moment.</p>}
          {history.slice(0, shown).map((d) => (
            <article key={d.day} className={card}>
              <h3 className="text-sm font-semibold first-letter:uppercase">{dayName(d.day)}</h3>
              <dl className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                {d.sleep && <div><dt className="inline">Sommeil : </dt><dd className="inline">{[SLEEP_LEVELS.find((l) => l.id === d.sleep!.quality)?.label, d.sleep.hours && `${String(d.sleep.hours).replace(".", ",")} h`].filter(Boolean).join(" · ")}</dd></div>}
                {d.energy && <div><dt className="inline">Énergie : </dt><dd className="inline">{BRAIN_STATES.find((s) => s.id === d.energy)?.label}</dd></div>}
                {d.feelings.length > 0 && <div><dt className="inline">Ressenti : </dt><dd className="inline">{d.feelings.join(", ")}</dd></div>}
                {d.habits.length > 0 && <div><dt className="inline">Habitudes : </dt><dd className="inline">{d.habits.join(", ")}</dd></div>}
              </dl>
            </article>
          ))}
          {history.length > shown && <Button variant="outline" onClick={() => setShown(30)} className="rounded-full">Voir les 30 jours</Button>}
        </>
      )}
    </HubShell>
  );
}
