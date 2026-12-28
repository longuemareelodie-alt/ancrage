import { useState } from "react";
import { Bell, ChevronDown, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import VoiceDictationButton from "@/components/VoiceDictationButton";
import MemberPicker, { type OwnMember } from "@/components/famille/MemberPicker";
import {
  EVENT_CATEGORIES, dayKey, eventFields, shiftDay, type AgendaEvent, type CalendarItem, type EventDraft,
} from "@/lib/organisation";

const OFFSETS = [
  { value: 1, label: "1h avant" },
  { value: 3, label: "3h avant" },
  { value: 12, label: "12h avant" },
  { value: 24, label: "24h avant" },
  { value: 48, label: "2 jours avant" },
  { value: 72, label: "3 jours avant" },
];

export type EventTarget = { event?: AgendaEvent; date?: string; time?: string };

const chip = (active: boolean) =>
  `inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
    active ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"
  }`;

type Props = {
  userId: string;
  target: EventTarget | null;
  items: CalendarItem[];
  members: OwnMember[];
  onClose: () => void;
  onSaved: () => void | Promise<void>;
};

export default function EventDialog(props: Props) {
  return (
    <Dialog open={!!props.target} onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-3xl p-5">
        {props.target && <EventForm key={props.target.event?.id ?? `${props.target.date}-${props.target.time}`} {...props} target={props.target} />}
      </DialogContent>
    </Dialog>
  );
}

function EventForm({ userId, target, items, members, onClose, onSaved }: Props & { target: EventTarget }) {
  const event = target.event;
  const today = dayKey(new Date());
  const [draft, setDraft] = useState<EventDraft>({
    title: event?.title ?? "",
    event_date: event?.event_date ?? target.date ?? today,
    event_time: event?.event_time?.slice(0, 5) ?? target.time ?? "",
    location: event?.location ?? "",
    category: event?.category ?? "perso",
    description: event?.description ?? "",
    reminder_offset_hours: event?.reminder_offset_hours ?? 24,
  });
  const [forMember, setForMember] = useState<string | null>(null);
  const [more, setMore] = useState(!!event);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (patch: Partial<EventDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const sameTime = draft.event_time
    ? items.filter((i) => i.date === draft.event_date && i.time === draft.event_time && i.key !== `agenda-${event?.id}`)
    : [];
  const memberName = members.find((m) => m.id === event?.profile_id)?.first_name;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim() || !draft.event_date) return toast.error("Ajoute un titre et une date");
    setBusy(true);
    const { error } = event
      ? await supabase.from("agenda_events").update(eventFields(draft, event)).eq("id", event.id).eq("user_id", userId)
      : await supabase.from("agenda_events").insert({ user_id: userId, profile_id: forMember, ...eventFields(draft) });
    setBusy(false);
    if (error) return toast.error("Je n'ai pas pu enregistrer. Réessaie dans un instant.");
    toast.success(event ? "Événement modifié" : "Événement ajouté");
    await onSaved();
    onClose();
  };

  const remove = async () => {
    if (!event) return;
    setBusy(true);
    const { error } = await supabase.from("agenda_events").delete().eq("id", event.id).eq("user_id", userId);
    setBusy(false);
    if (error) return toast.error("Je n'ai pas pu supprimer cet événement.");
    toast.success("Événement supprimé");
    await onSaved();
    onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <DialogHeader className="text-left">
        <DialogTitle>{event ? "Modifier l'événement" : "Nouvel événement"}</DialogTitle>
        <DialogDescription>{event ? "Change la date ou l'heure pour le déplacer." : "Un titre et une date suffisent."}</DialogDescription>
      </DialogHeader>
      <div className="flex items-center gap-2">
        <Input autoFocus placeholder="Qu'est-ce qui est prévu ?" aria-label="Titre" value={draft.title} onChange={(e) => set({ title: e.target.value })} className="h-11 rounded-full" />
        <VoiceDictationButton onText={(t) => set({ title: t })} label="Dicter le titre" />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {([["Aujourd'hui", today], ["Demain", shiftDay(today, 1)]] as const).map(([label, value]) => (
          <button key={label} type="button" aria-pressed={draft.event_date === value} onClick={() => set({ event_date: value })} className={chip(draft.event_date === value)}>{label}</button>
        ))}
        {event && (
          <button type="button" onClick={() => set({ event_date: shiftDay(draft.event_date, 7) })} className={chip(false)}>+ 1 semaine</button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input type="date" aria-label="Date" value={draft.event_date} onChange={(e) => set({ event_date: e.target.value })} className="rounded-full" />
        <Input type="time" aria-label="Heure" value={draft.event_time} onChange={(e) => set({ event_time: e.target.value })} className="rounded-full" />
      </div>
      {sameTime.length > 0 && (
        <p role="alert" className="rounded-2xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
          À la même heure : {sameTime.map((i) => i.title).join(", ")}
        </p>
      )}
      <div role="group" aria-label="Catégorie" className="flex flex-wrap gap-1.5">
        {EVENT_CATEGORIES.map((c) => (
          <button key={c.id} type="button" aria-pressed={draft.category === c.id} onClick={() => set({ category: c.id })} className={chip(draft.category === c.id)}>
            <span className={`h-2 w-2 rounded-full ${c.dot}`} aria-hidden="true" />{c.label}
          </button>
        ))}
      </div>
      {memberName && <p className="text-xs text-muted-foreground">Pour {memberName}</p>}
      <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-muted-foreground">
        {more ? "Moins d'options" : "Plus d'options"}<ChevronDown className={`h-3.5 w-3.5 ${more ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {more && (
        <div className="space-y-2">
          <Input placeholder="Lieu (optionnel)" aria-label="Lieu" value={draft.location} onChange={(e) => set({ location: e.target.value })} className="rounded-full" />
          {!event && (
            <MemberPicker members={members} value={forMember} onChange={setForMember} label="Pour qui ?" emptyLabel="Non précisé"
              hint="Ce choix ne se modifie plus ensuite. Les proches autorisés à voir l'agenda de ce membre verront ce rendez-vous." />
          )}
          <Select value={String(draft.reminder_offset_hours)} onValueChange={(v) => set({ reminder_offset_hours: Number(v) })}>
            <SelectTrigger className="rounded-full" aria-label="Rappel"><Bell className="mr-2 h-4 w-4 text-muted-foreground" /><SelectValue /></SelectTrigger>
            <SelectContent>{OFFSETS.map((o) => <SelectItem key={o.value} value={String(o.value)}>Rappel : {o.label}</SelectItem>)}</SelectContent>
          </Select>
          <div className="flex items-start gap-2">
            <Textarea placeholder="Notes (optionnel)" aria-label="Notes" rows={2} value={draft.description} onChange={(e) => set({ description: e.target.value })} className="rounded-2xl" />
            <VoiceDictationButton onText={(t) => set({ description: draft.description ? `${draft.description} ${t}` : t })} label="Dicter les notes" />
          </div>
        </div>
      )}
      <Button type="submit" disabled={busy} className="h-11 w-full rounded-full">{event ? "Enregistrer" : "Ajouter"}</Button>
      {event && (confirmDelete ? (
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)} className="flex-1 rounded-full">Garder</Button>
          <Button type="button" variant="destructive" disabled={busy} onClick={() => void remove()} className="flex-1 rounded-full">Confirmer la suppression</Button>
        </div>
      ) : (
        <Button type="button" variant="ghost" onClick={() => setConfirmDelete(true)} className="w-full rounded-full text-muted-foreground"><Trash2 className="mr-1.5 h-4 w-4" />Supprimer</Button>
      ))}
    </form>
  );
}
