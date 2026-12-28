import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { addMonths, format, isSameMonth, parseISO, startOfMonth } from "date-fns";
import { fr } from "date-fns/locale";
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Circle, Copy, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BillDialog, EntryDialog, type EntryDraft } from "@/components/budget/BudgetDialogs";
import { BudgetCopilot, CategoryBars, EstimateCard, HistoryPanel, SavingsPanel } from "@/components/budget/BudgetPanels";
import { useBudget } from "@/hooks/useBudget";
import { supabase } from "@/integrations/supabase/client";
import { budgetMonthKeyOf } from "@/lib/budgetMonth";
import {
  emojiFor, euro, monthOf, monthSummary, reclassification, risks, todayKey, topCategories, upcomingBills,
  type Bill, type Entry, type Kind,
} from "@/lib/budgetInsights";

const KIND_TITLES: Record<Kind, string> = { income: "Revenus", fixed: "Charges fixes", variable: "Dépenses variables" };

const day = (date: string, pattern = "d MMM yyyy") => format(parseISO(date), pattern, { locale: fr });

export default function Budget() {
  const { data, isError, refetch, uid, refresh, savePrefs, savingPrefs } = useBudget();
  const [params, setParams] = useSearchParams();
  const tab = params.get("onglet") ?? "vue";
  const [selMonth, setSelMonth] = useState<Date>(() => startOfMonth(new Date()));
  const [draft, setDraft] = useState<EntryDraft | null>(null);
  const [openBill, setOpenBill] = useState(false);
  const [copying, setCopying] = useState(false);
  const monthKey = format(selMonth, "yyyy-MM");
  const monthName = format(selMonth, "MMMM", { locale: fr });
  const isCurrent = isSameMonth(selMonth, new Date());

  const setTab = (value: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    next.set("onglet", value);
    return next;
  }, { replace: true });

  const entries = useMemo(() => data?.entries ?? [], [data]);
  const bills = useMemo(() => data?.bills ?? [], [data]);
  const summary = useMemo(() => monthSummary(entries, bills, monthKey), [entries, bills, monthKey]);
  const list = useMemo(() => monthOf(entries, monthKey), [entries, monthKey]);
  const monthBills = bills.filter((b) => b.due_date.slice(0, 7) === monthKey);
  const alerts = useMemo(() => risks(entries, bills, monthKey), [entries, bills, monthKey]);
  const categories = useMemo(() => topCategories(entries, monthKey), [entries, monthKey]);
  const next = upcomingBills(bills);

  const prevKey = useMemo(() => {
    const keys = [...entries.map(budgetMonthKeyOf), ...bills.map((b) => b.due_date.slice(0, 7))].filter((k) => k < monthKey).sort();
    return keys[keys.length - 1] ?? format(addMonths(selMonth, -1), "yyyy-MM");
  }, [entries, bills, monthKey, selMonth]);
  const prevEntries = entries.filter((e) => budgetMonthKeyOf(e) === prevKey && e.kind !== "variable");
  const prevBills = bills.filter((b) => b.due_date.slice(0, 7) === prevKey);
  const hasBase = list.some((e) => e.kind !== "variable");

  const copyPrevious = async () => {
    if (!uid || copying) return;
    setCopying(true);
    const month = `${monthKey}-01`;
    const rows = prevEntries.map((e) => ({ user_id: uid, kind: e.kind, category: e.category, label: e.label, amount_cents: e.amount_cents, recurring: true, month }));
    const billRows = prevBills
      .filter((b) => !monthBills.some((m) => m.label === b.label))
      .map((b) => ({ user_id: uid, label: b.label, amount_cents: b.amount_cents, due_date: `${monthKey}-${String(Math.min(28, Number(b.due_date.slice(8, 10)))).padStart(2, "0")}`, reminder_enabled: b.reminder_enabled, notes: b.notes }));
    const [r1, r2] = await Promise.all([
      rows.length ? supabase.from("budget_entries").insert(rows) : Promise.resolve({ error: null }),
      billRows.length ? supabase.from("bills").insert(billRows) : Promise.resolve({ error: null }),
    ]);
    setCopying(false);
    if (r1.error || r2.error) toast.error("Impossible de reprendre le mois précédent. Vérifie les lignes avant de réessayer.");
    else toast.success(`${monthName} est prêt 🌸 Vérifie juste les montants.`);
    refresh();
  };

  /** Toute écriture est confirmée par le serveur avant d'être affichée. */
  const write = async (request: PromiseLike<{ error: unknown }>, failure: string) => {
    const { error } = await request;
    if (error) toast.error(failure);
    refresh();
  };
  const removeEntry = (e: Entry) => {
    if (confirm(`Supprimer « ${e.label} » ?`)) void write(supabase.from("budget_entries").delete().eq("id", e.id), "Suppression impossible.");
  };
  const reclassify = (e: Entry, category: string) =>
    write(supabase.from("budget_entries").update({ category }).eq("id", e.id), "Changement impossible.");
  const removeBill = (b: Bill) => {
    if (confirm(`Supprimer la facture « ${b.label} » ?`)) void write(supabase.from("bills").delete().eq("id", b.id), "Suppression impossible.");
  };
  const togglePaid = (b: Bill) =>
    write(supabase.from("bills").update({ is_paid: !b.is_paid, paid_at: !b.is_paid ? new Date().toISOString() : null }).eq("id", b.id), "Changement impossible.");

  const billRow = (b: Bill, removable: boolean) => {
    const late = !b.is_paid && b.due_date < todayKey(new Date());
    return (
      <div key={b.id} className="flex items-center justify-between border-b py-2 last:border-0">
        <button onClick={() => togglePaid(b)} aria-label={`${b.is_paid ? "Marquer non payée" : "Marquer payée"} : ${b.label}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
          {b.is_paid
            ? <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
            : <Circle className={`h-5 w-5 shrink-0 ${late ? "text-destructive" : "text-muted-foreground"}`} />}
          <span className="min-w-0">
            <span className={`block truncate text-sm font-medium ${b.is_paid ? "text-muted-foreground line-through" : ""}`}>{b.label}</span>
            <span className={`block text-xs ${late ? "font-medium text-destructive" : "text-muted-foreground"}`}>{late ? "En retard · " : ""}{day(b.due_date)}</span>
          </span>
        </button>
        <span className="ml-2 shrink-0 text-sm font-semibold tabular-nums">{euro(b.amount_cents)}</span>
        {removable && (
          <Button size="icon" variant="ghost" aria-label={`Supprimer ${b.label}`} onClick={() => removeBill(b)}>
            <Trash2 className="h-4 w-4 text-muted-foreground" />
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="mx-auto max-w-2xl px-4 py-8 pb-24">
        <header className="mb-6">
          <h1 className="flex items-center gap-3 font-playfair text-3xl text-foreground md:text-4xl">
            <Wallet className="h-8 w-8 text-primary" /> Budget
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Ce qui rentre, ce qui sort et ce qu'il te reste, d'après ce que tu notes.</p>
        </header>

        <div className="mb-4 flex items-center justify-between rounded-2xl border bg-card p-2">
          <Button size="icon" variant="ghost" aria-label="Mois précédent" onClick={() => setSelMonth((d) => addMonths(d, -1))}><ChevronLeft className="h-5 w-5" /></Button>
          <div className="text-center">
            <p className="font-semibold capitalize">{format(selMonth, "MMMM yyyy", { locale: fr })}</p>
            {!isCurrent && <button className="text-xs text-primary underline" onClick={() => setSelMonth(startOfMonth(new Date()))}>Revenir à ce mois-ci</button>}
          </div>
          <Button size="icon" variant="ghost" aria-label="Mois suivant" onClick={() => setSelMonth((d) => addMonths(d, 1))}><ChevronRight className="h-5 w-5" /></Button>
        </div>

        {isError ? (
          <div role="alert" className="rounded-2xl border bg-card p-4 text-sm">
            Impossible de charger ton budget. Tes données ne sont pas perdues.
            <button type="button" onClick={() => refetch()} className="ml-2 font-semibold underline">Réessayer</button>
          </div>
        ) : !data ? (
          <p className="text-sm text-muted-foreground">Chargement…</p>
        ) : (
          <div className="space-y-4">
            <Card role="region" aria-label="Synthèse du mois">
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Solde disponible en {monthName}</p>
                <p className={`text-3xl font-semibold tabular-nums ${summary.hasIncome && summary.available < 0 ? "text-destructive" : "text-foreground"}`}>
                  {summary.hasIncome ? euro(summary.available) : "—"}
                </p>
                {!summary.hasIncome && <p className="text-xs text-muted-foreground">Aucun revenu noté ce mois : le solde ne peut pas être calculé.</p>}
                <dl className="mt-3 space-y-1.5 text-sm">
                  {[
                    ["Revenus", euro(summary.income)],
                    ["Charges fixes", `− ${euro(summary.fixed)}`],
                    ["Dépenses variables", `− ${euro(summary.variable)}`],
                    ...(summary.billsCents ? [[`Factures hors lignes (${summary.billsToDeduct.length})`, `− ${euro(summary.billsCents)}`]] : []),
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
                {summary.billsCents > 0 && (
                  <p className="mt-2 text-[11px] text-muted-foreground">Une facture notée aussi en ligne, avec le même nom et le même montant, n'est comptée qu'une fois.</p>
                )}
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <Button className="px-2" onClick={() => setDraft({ kind: "variable" })}><Plus className="mr-1 h-4 w-4" />Dépense</Button>
                  <Button className="px-2" variant="outline" onClick={() => setDraft({ kind: "income" })}><Plus className="mr-1 h-4 w-4" />Revenu</Button>
                  <Button className="px-2" variant="outline" onClick={() => setOpenBill(true)}><Plus className="mr-1 h-4 w-4" />Facture</Button>
                </div>
              </CardContent>
            </Card>

            {alerts.length > 0 && (
              <ul aria-label="À surveiller" className="space-y-2">
                {alerts.map((a) => (
                  <li key={a.text} className={`flex items-start gap-3 rounded-2xl border bg-card p-3 text-sm ${a.level === "high" ? "border-destructive/40" : "border-border"}`}>
                    <AlertCircle className={`h-5 w-5 shrink-0 ${a.level === "high" ? "text-destructive" : "text-muted-foreground"}`} />
                    <span>{a.text}</span>
                  </li>
                ))}
              </ul>
            )}

            {isCurrent && <EstimateCard entries={entries} bills={bills} prefs={data.prefs} savePrefs={savePrefs} saving={savingPrefs} />}

            <Tabs value={tab} onValueChange={setTab} className="w-full">
              <TabsList className="mb-4 grid w-full grid-cols-5">
                {[["vue", "Vue"], ["lignes", "Lignes"], ["factures", "Factures"], ["epargne", "Épargne"], ["historique", "Historique"]].map(([value, label]) => (
                  <TabsTrigger key={value} value={value} className="px-1 text-xs sm:text-sm">{label}</TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value="vue" className="space-y-4">
                {!hasBase && (prevEntries.length > 0 || prevBills.length > 0) && (
                  <Button variant="outline" className="w-full" onClick={copyPrevious} disabled={copying}>
                    <Copy className="mr-1 h-4 w-4" /> {copying ? "Un instant…" : `Reprendre les revenus et charges de ${day(`${prevKey}-01`, "MMMM")}`}
                  </Button>
                )}
                {next.length > 0 && (
                  <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-base">Prochaines échéances</CardTitle></CardHeader>
                    <CardContent>{next.slice(0, 4).map((b) => billRow(b, false))}</CardContent>
                  </Card>
                )}
                <Card>
                  <CardHeader className="pb-3"><CardTitle className="text-base">Où part l'argent</CardTitle></CardHeader>
                  <CardContent><CategoryBars categories={categories} /></CardContent>
                </Card>
                <BudgetCopilot key={monthKey} entries={entries} bills={bills} payDay={data.prefs.payDay} monthKey={monthKey} />
              </TabsContent>

              <TabsContent value="lignes" className="space-y-4">
                {(["income", "fixed", "variable"] as Kind[]).map((kind) => {
                  const lines = list.filter((e) => e.kind === kind);
                  return (
                    <Card key={kind}>
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                        <CardTitle className="text-base">
                          {KIND_TITLES[kind]}
                          <span className="ml-2 text-sm font-normal text-muted-foreground">· {euro(lines.reduce((s, e) => s + e.amount_cents, 0))}</span>
                        </CardTitle>
                        <Button size="sm" variant="ghost" aria-label={`Ajouter : ${KIND_TITLES[kind]}`} onClick={() => setDraft({ kind })}>
                          <Plus className="mr-1 h-4 w-4" /> Ajouter
                        </Button>
                      </CardHeader>
                      <CardContent>
                        {lines.length === 0 && <p className="py-2 text-sm text-muted-foreground">Aucune ligne pour l'instant.</p>}
                        {lines.map((e) => {
                          const better = reclassification(e);
                          return (
                            <div key={e.id} className="border-b py-2 last:border-0">
                              <div className="flex items-center gap-2">
                                <span className="text-lg" aria-hidden>{emojiFor(e.category)}</span>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium">{e.label}</p>
                                  <p className="truncate text-xs text-muted-foreground">{e.category}</p>
                                </div>
                                <span className="shrink-0 text-sm font-semibold tabular-nums">{euro(e.amount_cents)}</span>
                                <Button size="icon" variant="ghost" aria-label={`Modifier ${e.label}`} onClick={() => setDraft({ kind, entry: e })}>
                                  <Pencil className="h-4 w-4 text-muted-foreground" />
                                </Button>
                                <Button size="icon" variant="ghost" aria-label={`Supprimer ${e.label}`} onClick={() => removeEntry(e)}>
                                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                                </Button>
                              </div>
                              {better && (
                                <button type="button" onClick={() => reclassify(e, better)} className="ml-8 min-h-8 text-xs font-medium text-foreground underline">
                                  Ranger dans « {better} » ?
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </CardContent>
                    </Card>
                  );
                })}
              </TabsContent>

              <TabsContent value="factures">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                    <CardTitle className="text-base">Factures de {monthName}</CardTitle>
                    <Button size="sm" variant="ghost" onClick={() => setOpenBill(true)}><Plus className="mr-1 h-4 w-4" /> Ajouter</Button>
                  </CardHeader>
                  <CardContent>
                    {monthBills.length === 0 && <p className="py-2 text-sm text-muted-foreground">Aucune facture ce mois-ci.</p>}
                    {monthBills.map((b) => billRow(b, true))}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="epargne">
                <SavingsPanel
                  entries={entries}
                  goals={data.goals}
                  prefs={data.prefs}
                  savePrefs={savePrefs}
                  saving={savingPrefs}
                  available={summary.hasIncome ? summary.available : null}
                  monthKey={monthKey}
                />
              </TabsContent>

              <TabsContent value="historique">
                <HistoryPanel entries={entries} bills={bills} onOpenMonth={(key) => { setSelMonth(startOfMonth(parseISO(`${key}-01`))); setTab("lignes"); }} />
              </TabsContent>
            </Tabs>
          </div>
        )}
      </div>

      <EntryDialog draft={draft} month={`${monthKey}-01`} userId={uid} onClose={() => setDraft(null)} onSaved={refresh} />
      <BillDialog open={openBill} userId={uid} onClose={() => setOpenBill(false)} onSaved={refresh} />
    </div>
  );
}
