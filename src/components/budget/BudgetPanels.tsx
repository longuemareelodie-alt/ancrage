import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MessageCircleQuestion, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { budgetMonthKeyOf } from "@/lib/budgetMonth";
import {
  answerBudget, emojiFor, estimate, euro, fold, history, monthOf, parseAmount, QUESTIONS, savingIdea, SAVINGS_CATEGORY,
  type Answer, type Bill, type BudgetPrefs, type CategoryTotal, type Entry,
} from "@/lib/budgetInsights";

type SavePrefs = (change: (current: BudgetPrefs) => BudgetPrefs) => Promise<unknown>;

export function EstimateCard({ entries, bills, prefs, savePrefs, saving }: {
  entries: Entry[]; bills: Bill[]; prefs: BudgetPrefs; savePrefs: SavePrefs; saving: boolean;
}) {
  const [day, setDay] = useState(prefs.payDay ? String(prefs.payDay) : "");
  useEffect(() => setDay(prefs.payDay ? String(prefs.payDay) : ""), [prefs.payDay]);
  const result = estimate(entries, bills, prefs.payDay);
  const value = day.trim() === "" ? null : Number(day);
  const valid = value === null || (Number.isInteger(value) && value >= 1 && value <= 31);

  return (
    <Card aria-label="Reste à vivre" role="region">
      <CardContent className="space-y-3 p-4">
        {!result ? (
          <p className="text-sm text-muted-foreground">Note les revenus de ce mois pour estimer ce qu'il te reste à vivre.</p>
        ) : (
          <div>
            <p className="text-xs text-muted-foreground">
              Estimation jusqu'au {format(result.until, "d MMMM", { locale: fr })}
              {result.payDate ? " (prochaine rentrée)" : " (fin du mois)"}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {euro(result.perDay)}<span className="text-sm font-normal text-muted-foreground"> par jour</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {euro(result.available)} pour {result.days} jour{result.days > 1 ? "s" : ""}{result.days > 7 ? ` · ${euro(result.perWeek)} par semaine` : ""}
              {result.laterBillsCents > 0 ? ` · ${euro(result.laterBillsCents)} de factures du mois suivant déduites` : ""}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">Calculé comme si les revenus notés ce mois étaient déjà arrivés.</p>
          </div>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) void savePrefs((current) => ({ ...current, payDay: value })).catch(() => {});
          }}
        >
          <div className="flex-1">
            <Label htmlFor="pay-day" className="text-xs">Jour de ta prochaine rentrée d'argent</Label>
            <Input id="pay-day" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} placeholder="Ex : 5" className="mt-1 h-10" />
          </div>
          <Button type="submit" variant="outline" disabled={saving || !valid || value === prefs.payDay}>Valider</Button>
        </form>
        {!valid && <p role="alert" className="text-xs text-destructive">Indique un jour entre 1 et 31.</p>}
      </CardContent>
    </Card>
  );
}

export function CategoryBars({ categories }: { categories: CategoryTotal[] }) {
  const [all, setAll] = useState(false);
  if (categories.length === 0) return <p className="text-sm text-muted-foreground">Ajoute des dépenses pour voir où part l'argent.</p>;
  const max = categories[0].value;
  return (
    <div className="space-y-3">
      {(all ? categories : categories.slice(0, 5)).map((c) => (
        <div key={c.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate"><span aria-hidden>{emojiFor(c.name)} </span>{c.name}</span>
            <span className="shrink-0 tabular-nums">{euro(c.value)} · {c.share} %</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, (c.value / max) * 100)}%` }} />
          </div>
        </div>
      ))}
      {categories.length > 5 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="min-h-9 text-xs font-medium text-muted-foreground">
          {all ? "Réduire" : `Toutes les catégories (${categories.length})`}
        </button>
      )}
    </div>
  );
}

export function BudgetCopilot({ entries, bills, payDay, monthKey }: { entries: Entry[]; bills: Bill[]; payDay: number | null; monthKey: string }) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const answer: Answer | null = asked ? answerBudget(asked, { entries, bills, payDay }, monthKey) : null;
  const ask = (q: string) => { setAsked(q); setQuestion(""); };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><MessageCircleQuestion className="h-4 w-4 text-primary" /> Copilote budget</CardTitle>
        <p className="text-xs text-muted-foreground">Répond avec tes montants notés, sans IA. Rien n'est envoyé ailleurs.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {QUESTIONS.map((q) => (
            <button key={q} type="button" onClick={() => ask(q)} className="min-h-9 rounded-full border border-border px-3 text-xs font-medium">{q}</button>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (question.trim()) ask(question.trim()); }}>
          <Input value={question} onChange={(e) => setQuestion(e.target.value)} aria-label="Ta question sur le budget" placeholder="Ex : combien en courses ?" />
          <Button type="submit" variant="outline">Demander</Button>
        </form>
        {answer && (
          <div role="status" className="rounded-2xl bg-secondary/50 px-4 py-3 text-sm">
            <p className="text-xs text-muted-foreground">{asked}</p>
            <p className="mt-1 font-medium text-foreground">{answer.text}</p>
            {answer.details && <ul className="mt-2 space-y-1 text-foreground">{answer.details.map((d) => <li key={d}>{d}</li>)}</ul>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function GoalRow({ title, target, available, onSave, onRemove, saving }: {
  title: string; target: { targetCents: number; savedCents: number }; available: number | null;
  onSave: (t: { targetCents: number; savedCents: number }) => Promise<unknown>; onRemove: () => void; saving: boolean;
}) {
  const [editing, setEditing] = useState(target.targetCents === 0);
  const [goal, setGoal] = useState(target.targetCents ? String(target.targetCents / 100) : "");
  const [saved, setSaved] = useState(target.savedCents ? String(target.savedCents / 100) : "");
  const goalCents = parseAmount(goal);
  const savedCents = saved.trim() === "" || Number(saved.replace(",", ".")) === 0 ? 0 : parseAmount(saved);
  const percent = target.targetCents ? Math.min(100, Math.round((target.savedCents / target.targetCents) * 100)) : 0;
  const idea = available !== null && target.targetCents ? savingIdea(available, target.targetCents, target.savedCents) : null;

  return (
    <div className="space-y-2 border-b border-border/60 pb-3 last:border-0">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {target.targetCents > 0 && (
        <>
          <div role="progressbar" aria-label={`Progrès : ${title}`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">{euro(target.savedCents)} sur {euro(target.targetCents)} · {percent} %</p>
          {idea && (
            <p className="text-xs text-muted-foreground">
              Facultatif : mettre {euro(idea.monthly)} de côté par mois permettrait d'y arriver en environ {idea.months} mois.
            </p>
          )}
        </>
      )}
      {editing ? (
        <form
          className="grid grid-cols-2 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!goalCents || savedCents === null) return;
            void onSave({ targetCents: goalCents, savedCents }).then(() => setEditing(false)).catch(() => {});
          }}
        >
          <label className="text-xs text-muted-foreground">Montant visé (€)
            <Input inputMode="decimal" value={goal} onChange={(e) => setGoal(e.target.value)} className="mt-1" />
          </label>
          <label className="text-xs text-muted-foreground">Déjà de côté (€)
            <Input inputMode="decimal" value={saved} onChange={(e) => setSaved(e.target.value)} className="mt-1" />
          </label>
          <Button type="submit" size="sm" className="col-span-2" disabled={saving || !goalCents || savedCents === null}>Enregistrer le suivi</Button>
        </form>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" className="px-0" onClick={() => setEditing(true)}>Mettre à jour</Button>
          <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={onRemove}>Ne plus suivre</Button>
        </div>
      )}
    </div>
  );
}

export function SavingsPanel({ entries, goals, prefs, savePrefs, saving, available, monthKey }: {
  entries: Entry[]; goals: { id: string; title: string; done: boolean }[]; prefs: BudgetPrefs; savePrefs: SavePrefs;
  saving: boolean; available: number | null; monthKey: string;
}) {
  const [added, setAdded] = useState<string[]>([]);
  const lines = entries.filter((e) => e.category === SAVINGS_CATEGORY);
  const month = monthOf(lines, monthKey).reduce((s, e) => s + e.amount_cents, 0);
  const total = lines.filter((e) => budgetMonthKeyOf(e) <= monthKey).reduce((s, e) => s + e.amount_cents, 0);
  const tracked = goals.filter((g) => prefs.goals[g.id] || added.includes(g.id));
  const others = goals.filter((g) => !g.done && !tracked.includes(g));
  const forget = (id: string) => {
    setAdded((a) => a.filter((x) => x !== id));
    void savePrefs((current) => {
      const next = { ...current.goals };
      delete next[id];
      return { ...current, goals: next };
    }).catch(() => {});
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Mis de côté</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <p>Ce mois : <span className="font-semibold tabular-nums">{euro(month)}</span></p>
          <p className="text-muted-foreground">Total noté jusqu'ici : {euro(total)}</p>
          <p className="mt-1 text-xs text-muted-foreground">D'après tes lignes « {SAVINGS_CATEGORY} ».</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Mes objectifs d'épargne</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {goals.length === 0 && <p className="text-sm text-muted-foreground">Aucun objectif noté pour l'instant.</p>}
          {tracked.map((g) => (
            <GoalRow
              key={g.id}
              title={g.title}
              target={prefs.goals[g.id] ?? { targetCents: 0, savedCents: 0 }}
              available={available}
              saving={saving}
              onSave={(t) => savePrefs((current) => ({ ...current, goals: { ...current.goals, [g.id]: t } }))}
              onRemove={() => forget(g.id)}
            />
          ))}
          {others.length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground">Suivre un de tes objectifs :</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {others.map((g) => (
                  <button key={g.id} type="button" onClick={() => setAdded((a) => [...a, g.id])} className="min-h-9 rounded-full border border-border px-3 text-xs font-medium">
                    {g.title}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Link to="/moi/objectifs" className="inline-flex min-h-9 items-center text-xs font-semibold text-foreground underline">Créer ou modifier un objectif</Link>
        </CardContent>
      </Card>
    </div>
  );
}

export function HistoryPanel({ entries, bills, onOpenMonth }: { entries: Entry[]; bills: Bill[]; onOpenMonth: (key: string) => void }) {
  const [query, setQuery] = useState("");
  const months = history(entries, bills);
  const q = fold(query);
  const found = q.length >= 2 ? entries.filter((e) => fold(`${e.label} ${e.category}`).includes(q)) : [];
  const chart = [...months].slice(0, 6).reverse().map((m) => ({
    name: format(parseISO(`${m.key}-01`), "MMM", { locale: fr }), Revenus: m.income / 100, Dépenses: m.expenses / 100,
  }));

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Chercher dans l'historique" placeholder="Chercher une dépense" className="pl-9" />
      </div>
      {q.length >= 2 ? (
        <Card>
          <CardContent className="p-4 text-sm">
            {found.length === 0 ? (
              <p className="text-muted-foreground">Aucune ligne trouvée.</p>
            ) : (
              <>
                <p className="mb-2 text-xs text-muted-foreground">{found.length} ligne{found.length > 1 ? "s" : ""}</p>
                {found.slice(0, 50).map((e) => (
                  <button key={e.id} type="button" onClick={() => onOpenMonth(budgetMonthKeyOf(e))} className="flex w-full items-center justify-between gap-3 border-b py-2 text-left last:border-0">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{e.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{format(parseISO(`${budgetMonthKeyOf(e)}-01`), "MMMM yyyy", { locale: fr })} · {e.category}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{e.kind === "income" ? "+" : "−"}{euro(e.amount_cents)}</span>
                  </button>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      ) : months.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ton historique apparaîtra ici.</p>
      ) : (
        <>
          <Card>
            <CardContent className="p-2 pt-4">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart} margin={{ left: -8, right: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" vertical={false} />
                    <XAxis dataKey="name" fontSize={11} />
                    <YAxis fontSize={11} width={48} />
                    <Tooltip formatter={(v: number) => euro(Math.round(v * 100))} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Revenus" fill="hsl(var(--foreground) / 0.35)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Dépenses" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-sm">
              {months.map((m) => (
                <button key={m.key} type="button" onClick={() => onOpenMonth(m.key)} className="flex w-full items-center justify-between gap-3 border-b py-2.5 text-left last:border-0">
                  <span>
                    <span className="block font-medium capitalize">{m.label}</span>
                    <span className="block text-xs text-muted-foreground">+{euro(m.income)} · −{euro(m.expenses)}</span>
                  </span>
                  <span className={`shrink-0 tabular-nums ${m.income > 0 && m.balance < 0 ? "text-destructive" : ""}`}>
                    {m.income > 0 ? `Solde ${euro(m.balance)}` : "Revenus non notés"}
                  </span>
                </button>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
