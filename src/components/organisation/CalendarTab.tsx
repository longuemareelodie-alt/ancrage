import { useState } from "react";
import { Link } from "react-router-dom";
import { addMonths, format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { AlertTriangle, CheckSquare, ChevronLeft, ChevronRight, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Checkbox } from "@/components/ui/checkbox";
import {
  EVENT_CATEGORIES, categoryOf, conflictLabel, dayKey, findConflicts, isBusyDay, monthDays, openTasksOn,
  shiftDay, toCalendarItems, weekDays, type CalendarItem, type Conflict, type Todo,
} from "@/lib/organisation";
import type { OrganisationData } from "@/hooks/useOrganisation";
import type { EventTarget } from "@/components/organisation/EventDialog";

type View = "upcoming" | "day" | "week" | "month";
const VIEWS: [View, string][] = [["upcoming", "À venir"], ["day", "Jour"], ["week", "Semaine"], ["month", "Mois"]];
const UPCOMING_STEP = 30;

export const dayTitle = (key: string, today = dayKey(new Date())) =>
  key === today ? "Aujourd'hui" : key === shiftDay(today, 1) ? "Demain" : format(parseISO(key), "EEEE d MMMM", { locale: fr });

type Props = {
  data: OrganisationData;
  onOpen: (target: EventTarget) => void;
  onChanged: () => void | Promise<void>;
};

export default function CalendarTab({ data, onOpen, onChanged }: Props) {
  const today = dayKey(new Date());
  const [view, setView] = useState<View>("upcoming");
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<string | null>(null);
  const [limit, setLimit] = useState(UPCOMING_STEP);

  const all = toCalendarItems(data.events, data.appointments);
  const conflicts = findConflicts(all);
  const items = category ? all.filter((i) => categoryOf(i.category).id === category) : all;
  const memberName = (id: string | null) => data.members.find((m) => m.id === id)?.first_name;
  const itemsOn = (key: string) => items.filter((i) => i.date === key);
  const busyOn = (key: string) => isBusyDay(all.filter((i) => i.date === key).length, openTasksOn(data.todos, key).length);
  const conflictOn = (key: string) => all.some((i) => i.date === key && conflicts.get(i.key)?.level === "same");

  const open = (item: CalendarItem) => {
    const event = data.events.find((e) => e.id === item.id);
    if (event) onOpen({ event });
  };

  const toggleTask = async (task: Todo) => {
    const { error } = await supabase.from("todo_items").update({ done: !task.done }).eq("id", task.id);
    if (error) return toast.error("Je n'ai pas pu modifier cette tâche.");
    await onChanged();
  };

  const card = (item: CalendarItem, conflict?: Conflict) => {
    const cat = categoryOf(item.category);
    const body = (
      <>
        <span className="w-12 shrink-0 text-sm font-bold tabular-nums">{item.time ?? "—"}</span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-[15px] font-semibold leading-snug">{item.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span>{item.kind === "rdv" ? "Rendez-vous santé" : cat.label}</span>
            {!item.time && <span>Toute la journée</span>}
            {memberName(item.profileId) && <span>Pour {memberName(item.profileId)}</span>}
            {item.location && <span className="inline-flex items-center gap-0.5"><MapPin className="h-3 w-3" aria-hidden="true" />{item.location}</span>}
          </span>
          {conflict && (
            <span className={`mt-1 flex items-start gap-1 text-xs font-medium ${conflict.level === "same" ? "text-destructive" : "text-muted-foreground"}`}>
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />{conflictLabel(conflict)}
            </span>
          )}
        </span>
      </>
    );
    const style = `flex w-full items-start gap-3 rounded-2xl border border-l-4 border-border/70 bg-card p-3 text-left ${cat.bar}`;
    return item.kind === "agenda" ? (
      <button key={item.key} type="button" onClick={() => open(item)} className={style} aria-label={`Modifier ${item.title}`}>{body}</button>
    ) : (
      <Link key={item.key} to="/sante/rendez-vous" className={style}>{body}</Link>
    );
  };

  const taskCard = (task: Todo, showDate = false) => (
    <label key={task.id} className="flex min-h-[48px] items-center gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-3 py-2">
      <Checkbox checked={task.done} onCheckedChange={() => void toggleTask(task)} className="h-5 w-5 rounded-full" aria-label={task.title} />
      <span className="min-w-0 flex-1 text-sm">
        {task.title}
        {showDate && task.due_date && <span className="ml-1 text-xs text-destructive">· prévue le {format(parseISO(task.due_date), "d MMM", { locale: fr })}</span>}
      </span>
      <CheckSquare className="h-3.5 w-3.5 text-muted-foreground" aria-label="Tâche" />
    </label>
  );

  const loadBadge = (key: string) => busyOn(key) && (
    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary-dark">Journée chargée</span>
  );

  const dayBlock = (key: string, withTasks = true, limitItems?: CalendarItem[]) => {
    const dayItems = limitItems ?? itemsOn(key);
    const tasks = withTasks && !category ? openTasksOn(data.todos, key) : [];
    return (
      <section key={key} aria-label={dayTitle(key, today)}>
        <div className="mb-2 flex flex-wrap items-center gap-2 px-1">
          <h3 className="text-sm font-semibold first-letter:uppercase">{dayTitle(key, today)}</h3>
          {loadBadge(key)}
          <button type="button" onClick={() => onOpen({ date: key })} aria-label={`Ajouter un événement ${dayTitle(key, today)}`}
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground"><Plus className="h-4 w-4" /></button>
        </div>
        <div className="space-y-2">
          {dayItems.map((i) => card(i, conflicts.get(i.key)))}
          {tasks.map((t) => taskCard(t))}
          {dayItems.length + tasks.length === 0 && <p className="px-1 text-sm text-muted-foreground">Rien de prévu.</p>}
        </div>
      </section>
    );
  };

  const step = (direction: 1 | -1) => setDate(
    view === "month" ? dayKey(addMonths(parseISO(date), direction)) : shiftDay(date, direction * (view === "week" ? 7 : 1)),
  );
  const week = weekDays(date);
  const rangeTitle = view === "month" ? format(parseISO(date), "MMMM yyyy", { locale: fr })
    : view === "week" ? `${format(parseISO(week[0]), "d MMM", { locale: fr })} – ${format(parseISO(week[6]), "d MMM", { locale: fr })}`
    : format(parseISO(date), "d MMMM yyyy", { locale: fr });

  const upcoming = items.filter((i) => i.date >= today);
  const past = items.filter((i) => i.date < today).reverse();
  const dueTasks = category ? [] : data.todos.filter((t) => !t.done && t.due_date && t.due_date >= today && t.due_date <= shiftDay(today, 13));
  const lateTasks = category ? [] : data.todos.filter((t) => !t.done && t.due_date && t.due_date < today);
  const upcomingDays = [...new Set([...upcoming.slice(0, limit).map((i) => i.date), ...dueTasks.map((t) => t.due_date!)])].sort();

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Affichage du calendrier" className="grid grid-cols-4 rounded-full bg-muted p-1">
        {VIEWS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
            className={`min-h-9 rounded-full text-xs font-semibold ${view === id ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{label}</button>
        ))}
      </div>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]" role="group" aria-label="Filtrer par catégorie">
        <button type="button" aria-pressed={category === null} onClick={() => setCategory(null)}
          className={`min-h-9 shrink-0 rounded-full border px-3 text-xs ${category === null ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>Tout</button>
        {EVENT_CATEGORIES.map((c) => (
          <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(category === c.id ? null : c.id)}
            className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs ${category === c.id ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
            <span className={`h-2 w-2 rounded-full ${c.dot}`} aria-hidden="true" />{c.label}
          </button>
        ))}
      </div>

      {view !== "upcoming" && (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => step(-1)} aria-label="Période précédente" className="flex h-11 w-11 items-center justify-center rounded-full border border-border"><ChevronLeft className="h-4 w-4" /></button>
          <p className="min-w-0 flex-1 text-center text-sm font-bold first-letter:uppercase" aria-live="polite">{rangeTitle}</p>
          <button type="button" onClick={() => step(1)} aria-label="Période suivante" className="flex h-11 w-11 items-center justify-center rounded-full border border-border"><ChevronRight className="h-4 w-4" /></button>
          {date !== today && <button type="button" onClick={() => setDate(today)} className="min-h-11 rounded-full border border-border px-3 text-xs font-semibold">Aujourd'hui</button>}
        </div>
      )}

      {view === "day" && dayBlock(date)}
      {view === "week" && <div className="space-y-4">{week.map((key) => dayBlock(key))}</div>}

      {view === "month" && (
        <>
          <div className="rounded-3xl border border-border/70 bg-card p-2">
            <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-semibold text-muted-foreground" aria-hidden="true">
              {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => <span key={i}>{d}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {monthDays(date).map((key) => {
                const dayItems = itemsOn(key);
                const busy = busyOn(key);
                const clash = conflictOn(key);
                const inMonth = key.slice(0, 7) === date.slice(0, 7);
                const label = [
                  format(parseISO(key), "d MMMM", { locale: fr }),
                  dayItems.length ? `${dayItems.length} événement${dayItems.length > 1 ? "s" : ""}` : "",
                  busy ? "journée chargée" : "",
                  clash ? "horaires en conflit" : "",
                ].filter(Boolean).join(", ");
                return (
                  <button key={key} type="button" onClick={() => setDate(key)} aria-label={label} aria-pressed={key === date}
                    className={`relative flex min-h-[48px] flex-col items-center justify-start rounded-xl pt-1 text-sm ${
                      key === date ? "ring-2 ring-foreground" : ""
                    } ${busy ? "bg-primary/20" : ""} ${inMonth ? "" : "opacity-35"}`}>
                    <span className={key === today ? "flex h-6 w-6 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground" : "h-6 leading-6"}>{Number(key.slice(8))}</span>
                    <span className="mt-1 flex h-2 gap-0.5" aria-hidden="true">
                      {dayItems.slice(0, 3).map((i) => <span key={i.key} className={`h-1.5 w-1.5 rounded-full ${categoryOf(i.category).dot}`} />)}
                    </span>
                    {clash && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-destructive" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            <p className="px-1 pt-2 text-[11px] text-muted-foreground">Fond rosé : journée chargée · Point rouge : deux événements à la même heure</p>
          </div>
          {dayBlock(date)}
        </>
      )}

      {view === "upcoming" && (
        <div className="space-y-4">
          {lateTasks.length > 0 && (
            <section aria-label="Tâches en retard" className="space-y-2">
              <h3 className="px-1 text-sm font-semibold text-destructive">En retard</h3>
              {lateTasks.map((t) => taskCard(t, true))}
            </section>
          )}
          {upcomingDays.map((key) => dayBlock(key, true, upcoming.filter((i) => i.date === key)))}
          {upcomingDays.length === 0 && (
            <p className="rounded-3xl border border-border/70 bg-card px-4 py-8 text-center text-sm text-muted-foreground">Rien à venir. Ton agenda est tout léger.</p>
          )}
          {upcoming.length > limit && (
            <button type="button" onClick={() => setLimit(limit + UPCOMING_STEP)} className="min-h-11 w-full rounded-full border border-border text-sm font-semibold">Voir plus loin</button>
          )}
          {past.length > 0 && (
            <details>
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-muted-foreground">Événements passés ({past.length})</summary>
              <div className="space-y-2 opacity-70">
                {past.slice(0, 20).map((i) => (
                  <div key={i.key}>
                    <p className="px-1 pb-1 text-xs text-muted-foreground">{format(parseISO(i.date), "d MMMM yyyy", { locale: fr })}</p>
                    {card(i)}
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
