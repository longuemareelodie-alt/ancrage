import { useEffect, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES, parseAmount, suggestCategory, type Entry, type Kind } from "@/lib/budgetInsights";

export type EntryDraft = { kind: Kind; entry?: Entry };

const KINDS: { kind: Kind; label: string }[] = [
  { kind: "variable", label: "Dépense" },
  { kind: "fixed", label: "Charge fixe" },
  { kind: "income", label: "Revenu" },
];

const defaultCategory = (kind: Kind) => (kind === "income" ? "Autres revenus" : kind === "fixed" ? "Abonnements" : "Divers");

/** Ajout et correction d'une ligne : la catégorie est proposée d'après le libellé, et reste modifiable. */
export function EntryDialog({ draft, month, userId, onClose, onSaved }: {
  draft: EntryDraft | null; month: string; userId?: string; onClose: () => void; onSaved: () => void;
}) {
  const [kind, setKind] = useState<Kind>("variable");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const entry = draft?.entry;

  useEffect(() => {
    if (!draft) return;
    setKind(draft.entry?.kind ?? draft.kind);
    setLabel(draft.entry?.label ?? "");
    setAmount(draft.entry ? String(draft.entry.amount_cents / 100).replace(".", ",") : "");
    setPicked(draft.entry?.category ?? null);
  }, [draft]);

  const category = picked ?? suggestCategory(label, kind) ?? defaultCategory(kind);
  const options = CATEGORIES[kind].some((c) => c.name === category) ? CATEGORIES[kind] : [{ name: category, emoji: "•" }, ...CATEGORIES[kind]];
  const cents = parseAmount(amount);

  const save = async () => {
    if (!userId || !label.trim() || !cents || saving) return;
    setSaving(true);
    const values = { kind, category, label: label.trim(), amount_cents: cents };
    const result = entry
      ? await supabase.from("budget_entries").update(values).eq("id", entry.id).eq("user_id", userId)
      : await supabase.from("budget_entries").insert({ ...values, user_id: userId, month });
    setSaving(false);
    if (result.error) return toast.error("Enregistrement impossible. Réessaie.");
    toast.success(entry ? "Ligne corrigée" : "Ajouté");
    onClose();
    onSaved();
  };

  return (
    <Dialog open={!!draft} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{entry ? "Modifier la ligne" : "Nouvelle ligne"}</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div role="group" aria-label="Type" className="grid grid-cols-3 gap-2">
            {KINDS.map((k) => (
              <Button key={k.kind} type="button" size="sm" variant={kind === k.kind ? "default" : "outline"} aria-pressed={kind === k.kind}
                onClick={() => { setKind(k.kind); setPicked(null); }}>
                {k.label}
              </Button>
            ))}
          </div>
          <div>
            <Label htmlFor="entry-amount">Montant (€)</Label>
            <Input id="entry-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
          </div>
          <div>
            <Label htmlFor="entry-label">Libellé</Label>
            <Input id="entry-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex : Courses Lidl" />
          </div>
          <div>
            <Label>Catégorie</Label>
            <Select value={category} onValueChange={setPicked}>
              <SelectTrigger aria-label="Catégorie"><SelectValue /></SelectTrigger>
              <SelectContent>
                {options.map((c) => <SelectItem key={c.name} value={c.name}><span className="mr-2">{c.emoji}</span>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter><Button type="submit" disabled={saving || !label.trim() || !cents}>Enregistrer</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BillDialog({ open, userId, onClose, onSaved }: { open: boolean; userId?: string; onClose: () => void; onSaved: () => void }) {
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState("");
  const [saving, setSaving] = useState(false);
  const cents = parseAmount(amount);

  useEffect(() => { if (open) { setLabel(""); setAmount(""); setDue(format(new Date(), "yyyy-MM-dd")); } }, [open]);

  const save = async () => {
    if (!userId || !label.trim() || !cents || !due || saving) return;
    setSaving(true);
    const { error } = await supabase.from("bills").insert({ user_id: userId, label: label.trim(), amount_cents: cents, due_date: due });
    setSaving(false);
    if (error) return toast.error("Enregistrement impossible. Réessaie.");
    toast.success("Facture ajoutée");
    onClose();
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Ajouter une facture</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div><Label htmlFor="bill-label">Libellé</Label><Input id="bill-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex : EDF" /></div>
          <div><Label htmlFor="bill-amount">Montant (€)</Label><Input id="bill-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></div>
          <div><Label htmlFor="bill-due">Date d'échéance</Label><Input id="bill-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></div>
          <DialogFooter><Button type="submit" disabled={saving || !label.trim() || !cents || !due}>Enregistrer</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
