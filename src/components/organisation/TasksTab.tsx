import { useState } from "react";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { Bell, CheckSquare, ChevronDown, Clock, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import MascotPicker from "@/components/pulse/MascotPicker";
import VoiceDictationButton from "@/components/VoiceDictationButton";
import { guessDomain, mascotOf, type PulseDomain } from "@/data/pulseMascots";
import { usePulseState } from "@/hooks/usePulseState";
import { useCopilotProfile } from "@/hooks/useCopilotProfile";
import type { OrganisationData } from "@/hooks/useOrganisation";
import { readDayPriorities } from "@/lib/copilotProfile";
import { isHighPriority, isUrgentTask } from "@/lib/dayPlan";
import {
  dayKey, groupOpenTasks, rescheduleFields, shiftDay, suggestSpread, toCalendarItems, type Move, type PlanDay, type Todo,
} from "@/lib/organisation";

const OFFSETS = [
  { value: 0, label: "Le jour même" },
  { value: 24, label: "1 jour avant" },
  { value: 48, label: "2 jours avant" },
  { value: 72, label: "3 jours avant" },
];
const HISTORY_STEP = 20;
const REASONS: Record<Move["reason"], string> = { retard: "en retard", charge: "journée trop pleine", "sans-date": "sans date" };

const pill = "min-h-9 rounded-full border border-border px-3 text-xs font-semibold text-foreground disabled:opacity-50";
const shortDay = (key: string) => format(parseISO(key), "EEE d MMM", { locale: fr });

type Props = { userId: string; data: OrganisationData; onChanged: () => void | Promise<void> };

export default function TasksTab({ userId, data, onChanged }: Props) {
  const today = dayKey(new Date());
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("normal");
  const [dueDate, setDueDate] = useState("");
  const [reminderOffset, setReminderOffset] = useState(24);
  const [domain, setDomain] = useState<PulseDomain | null>(null);
  const [profileId, setProfileId] = useState("aucun");
  const [more, setMore] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [showPlan, setShowPlan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [historyLimit, setHistoryLimit] = useState(HISTORY_STEP);
  const { state: energy } = usePulseState();
  const { profile } = useCopilotProfile();

  const groups = groupOpenTasks(data.todos, today);
  const openCount = data.todos.filter((t) => !t.done).length;
  const done = data.todos.filter((t) => t.done).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const nameOf = (id: string | null) => data.members.find((m) => m.id === id)?.first_name ?? null;

  const commitments = toCalendarItems(data.events, data.appointments);
  const days: Record<string, PlanDay> = {};
  for (let i = 0; i < 7; i++) {
    const key = shiftDay(today, i);
    const planner = data.planner.find((p) => p.day === key);
    days[key] = {
      commitments: commitments.filter((c) => c.date === key).length,
      priorities: readDayPriorities(planner?.priorities).length,
      lightDay: planner?.light_day ?? false,
    };
  }
  const plan = suggestSpread(data.todos, { today, days, availableMinutes: profile.preferences.availableMinutes, energy });

  const write = async (request: PromiseLike<{ error: unknown }>, failure: string) => {
    const { error } = await request;
    if (error) { toast.error(failure); return false; }
    await onChanged();
    return true;
  };
  const update = (id: string, patch: Partial<Todo> & { reminder_sent_at?: null }) =>
    write(supabase.from("todo_items").update(patch).eq("id", id), "Je n'ai pas pu modifier cette tâche.");
  const move = async (task: Todo, date: string | null) => {
    if (await update(task.id, rescheduleFields(date))) toast.success(date ? `Reportée au ${shortDay(date)}` : "Date retirée");
  };
  const remove = (id: string) => write(supabase.from("todo_items").delete().eq("id", id), "Je n'ai pas pu supprimer cette tâche.");

  const add = async () => {
    if (!title.trim()) return;
    const ok = await write(supabase.from("todo_items").insert({
      user_id: userId, title: title.trim(), priority, due_date: dueDate || null, reminder_offset_hours: reminderOffset,
      domain: domain ?? guessDomain(title), profile_id: profileId === "aucun" ? null : profileId,
    }), "Je n'ai pas pu ajouter la tâche.");
    if (!ok) return;
    setTitle(""); setDueDate(""); setPriority("normal"); setReminderOffset(24); setDomain(null); setProfileId("aucun");
  };

  const applyPlan = async (moves: Move[]) => {
    setBusy(true);
    const results = await Promise.all(moves.map((m) => supabase.from("todo_items").update(rescheduleFields(m.to)).eq("id", m.task.id)));
    await onChanged();
    setBusy(false);
    const failed = results.filter((r) => r.error).length;
    if (failed) toast.error(`${failed} tâche${failed > 1 ? "s n'ont" : " n'a"} pas pu être déplacée${failed > 1 ? "s" : ""}.`);
    else toast.success(moves.length > 1 ? "Tâches réparties" : "Tâche déplacée");
  };

  const row = (t: Todo) => {
    const expanded = openId === t.id;
    const important = isHighPriority(t.priority);
    return (
      <div key={t.id} className="rounded-3xl border border-border/70 bg-card p-3">
        <div className="flex items-start gap-3">
          <Checkbox checked={t.done} onCheckedChange={() => void update(t.id, { done: true })} className="mt-1 h-5 w-5 rounded-full" aria-label={`Marquer « ${t.title} » comme fait`} />
          <MascotPicker value={t.domain as PulseDomain | null} onChange={(d) => void update(t.id, { domain: d })} showLabel={false} />
          <div className="min-w-0 flex-1">
            <p className="break-words text-[15px] font-medium leading-snug">{t.title}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {isUrgentTask(t, today) && <Badge variant="destructive" className="rounded-full text-[11px]">Urgent</Badge>}
              {important && <Badge variant="outline" className="rounded-full border-primary/50 text-[11px] text-primary-dark">Important</Badge>}
              {mascotOf(t.domain as PulseDomain | null) && <Badge variant="outline" className="rounded-full text-[11px] font-normal">{mascotOf(t.domain as PulseDomain | null)!.name}</Badge>}
              {nameOf(t.profile_id) && <Badge variant="outline" className="rounded-full text-[11px] font-normal">pour {nameOf(t.profile_id)}</Badge>}
              {t.due_date && (
                <span className={`inline-flex items-center gap-1 text-xs ${t.due_date < today ? "text-destructive" : "text-muted-foreground"}`}>
                  <Clock className="h-3 w-3" aria-hidden="true" />{shortDay(t.due_date)}
                </span>
              )}
            </div>
          </div>
          <button type="button" aria-pressed={important} aria-label={`Important : ${t.title}`} onClick={() => void update(t.id, { priority: important ? "normal" : "haute" })} className="flex h-9 w-9 shrink-0 items-center justify-center">
            <Star className={`h-4 w-4 ${important ? "fill-primary text-primary" : "text-muted-foreground"}`} />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 pl-8">
          <button type="button" onClick={() => void move(t, shiftDay(today, 1))} className={pill}>Demain</button>
          <button type="button" onClick={() => void move(t, shiftDay(today, 7))} className={pill}>Dans 7 jours</button>
          <button type="button" aria-expanded={expanded} aria-label={`Plus de choix : ${t.title}`} onClick={() => setOpenId(expanded ? null : t.id)} className={`${pill} inline-flex items-center gap-1`}>
            Plus<ChevronDown className={`h-3.5 w-3.5 ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        </div>
        {expanded && (
          <div className="mt-2 space-y-2 pl-8">
            <Input type="date" aria-label={`Échéance de ${t.title}`} value={t.due_date ?? ""} onChange={(e) => e.target.value && void move(t, e.target.value)} className="rounded-full bg-background" />
            <div className="flex flex-wrap gap-2">
              <Select value={important ? "haute" : t.priority === "basse" ? "basse" : "normal"} onValueChange={(v) => void update(t.id, { priority: v })}>
                <SelectTrigger className="h-9 w-auto rounded-full text-xs" aria-label="Priorité"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="basse">Peut attendre</SelectItem>
                  <SelectItem value="normal">Normale</SelectItem>
                  <SelectItem value="haute">Important</SelectItem>
                </SelectContent>
              </Select>
              {t.due_date && (
                <>
                  <Select value={String(t.reminder_offset_hours ?? 24)} onValueChange={(v) => void update(t.id, { reminder_offset_hours: Number(v), reminder_sent_at: null })}>
                    <SelectTrigger className="h-9 w-auto rounded-full text-xs" aria-label="Rappel"><Bell className="mr-1.5 h-3 w-3 text-muted-foreground" /><SelectValue /></SelectTrigger>
                    <SelectContent>{OFFSETS.map((o) => <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>)}</SelectContent>
                  </Select>
                  <button type="button" onClick={() => void move(t, null)} className={pill}>Sans date</button>
                </>
              )}
              <button type="button" onClick={() => void remove(t.id)} className={`${pill} inline-flex items-center gap-1 text-muted-foreground`}><Trash2 className="h-3.5 w-3.5" />Supprimer</button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-3xl border border-border/70 bg-card p-4">
        <div className="flex items-center gap-2">
          <Input placeholder="Une chose à faire…" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void add()} className="h-11 rounded-full bg-background" />
          <VoiceDictationButton onText={(t) => setTitle(t)} label="Dicter la tâche" />
          <Button onClick={() => void add()} size="icon" className="h-11 w-11 shrink-0 rounded-full" aria-label="Ajouter"><Plus className="h-5 w-5" /></Button>
        </div>
        {more && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="rounded-full bg-background" aria-label="Priorité"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="basse">Peut attendre</SelectItem>
                  <SelectItem value="normal">Normale</SelectItem>
                  <SelectItem value="haute">Important</SelectItem>
                </SelectContent>
              </Select>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} aria-label="Pour quand" className="rounded-full bg-background" />
            </div>
            <Select value={String(reminderOffset)} onValueChange={(v) => setReminderOffset(Number(v))}>
              <SelectTrigger className="rounded-full bg-background" aria-label="Rappel"><Bell className="mr-2 h-4 w-4 text-muted-foreground" /><SelectValue /></SelectTrigger>
              <SelectContent>{OFFSETS.map((o) => <SelectItem key={o.value} value={String(o.value)}>Rappel : {o.label}</SelectItem>)}</SelectContent>
            </Select>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Compagnon :</span>
                <MascotPicker value={domain} onChange={setDomain} />
              </div>
              {data.members.length > 0 && (
                <Select value={profileId} onValueChange={setProfileId}>
                  <SelectTrigger className="h-9 w-auto min-w-[130px] rounded-full bg-background text-xs" aria-label="Pour qui ?"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aucun">Pour moi</SelectItem>
                    {data.members.map((m) => <SelectItem key={m.id} value={m.id}>Pour {m.first_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        )}
        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          {more ? "Moins d'options" : "Plus d'options"}<ChevronDown className={`h-3.5 w-3.5 ${more ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      </div>

      {(plan.moves.length > 0 || plan.unplaced > 0) && (
        <section aria-label="Répartir mes tâches" className="rounded-3xl border border-primary/30 bg-secondary p-4">
          <button type="button" aria-expanded={showPlan} onClick={() => setShowPlan((s) => !s)} className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-semibold">
            Répartir mes tâches sur 7 jours
            <ChevronDown className={`h-4 w-4 shrink-0 ${showPlan ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {showPlan && (
            <div className="mt-2 space-y-2">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Proposition selon tes rendez-vous, tes priorités, tes journées légères et ton temps disponible. Rien ne bouge sans ton accord.
              </p>
              {plan.moves.map((m) => (
                <div key={m.task.id} className="flex items-center gap-2 rounded-2xl bg-card px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm">{m.task.title}</p>
                    <p className="text-xs text-muted-foreground">{shortDay(m.to)} · {REASONS[m.reason]}</p>
                  </div>
                  <button type="button" disabled={busy} aria-label={`Déplacer ${m.task.title}`} onClick={() => void applyPlan([m])} className={pill}>Déplacer</button>
                </div>
              ))}
              {plan.unplaced > 0 && (
                <p className="text-xs text-muted-foreground">
                  {plan.unplaced} tâche{plan.unplaced > 1 ? "s ne rentrent" : " ne rentre"} pas dans ces 7 jours. Elle{plan.unplaced > 1 ? "s restent" : " reste"} en place.
                </p>
              )}
              {plan.moves.length > 1 && (
                <Button disabled={busy} onClick={() => void applyPlan(plan.moves)} className="h-11 w-full rounded-full">Appliquer les {plan.moves.length} propositions</Button>
              )}
            </div>
          )}
        </section>
      )}

      {openCount === 0 && (
        <div className="flex flex-col items-center px-6 py-8 text-center">
          <CheckSquare className="h-6 w-6 text-primary-dark" aria-hidden="true" />
          <p className="mt-3 text-[15px] font-semibold">Rien à porter pour l'instant</p>
          <p className="mt-1 text-sm text-muted-foreground">Pose ici ce qui tourne dans ta tête. Une chose à la fois.</p>
        </div>
      )}
      {groups.map((group) => (
        <section key={group.id} aria-label={group.label}>
          <h3 className={`mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${group.id === "urgent" ? "text-destructive" : "text-muted-foreground"}`}>
            {group.label} · {group.tasks.length}
          </h3>
          <div className="space-y-2">{group.tasks.map(row)}</div>
        </section>
      ))}

      {done.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-muted-foreground">Historique · {done.length} terminée{done.length > 1 ? "s" : ""}</summary>
          <div className="space-y-2">
            {done.slice(0, historyLimit).map((t) => (
              <div key={t.id} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card px-3 py-2">
                <Checkbox checked onCheckedChange={() => void update(t.id, { done: false })} className="h-5 w-5 rounded-full" aria-label={`Remettre « ${t.title} » à faire`} />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm text-muted-foreground line-through">{t.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Terminée le {format(parseISO(t.updated_at), "d MMMM yyyy", { locale: fr })}
                    {nameOf(t.profile_id) ? ` · pour ${nameOf(t.profile_id)}` : ""}
                  </p>
                </div>
                {deleteId === t.id ? (
                  <button type="button" onClick={() => void remove(t.id)} className="min-h-9 rounded-full bg-destructive px-3 text-xs font-semibold text-destructive-foreground">Confirmer</button>
                ) : (
                  <button type="button" onClick={() => setDeleteId(t.id)} aria-label={`Supprimer ${t.title}`} className="flex h-9 w-9 items-center justify-center text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
            ))}
            {done.length > historyLimit && (
              <button type="button" onClick={() => setHistoryLimit(historyLimit + HISTORY_STEP)} className="min-h-11 w-full rounded-full border border-border text-sm font-semibold">Voir plus</button>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
