import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Bell, Calendar, CheckSquare, Pin, Plus, ShoppingCart, Sun, StickyNote, Trash2, type LucideIcon } from "lucide-react";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import VoiceDictationButton from "@/components/VoiceDictationButton";
import DayPlanner from "@/components/organisation/DayPlanner";
import CalendarTab, { dayTitle } from "@/components/organisation/CalendarTab";
import TasksTab from "@/components/organisation/TasksTab";
import EventDialog, { type EventTarget } from "@/components/organisation/EventDialog";
import { useOrganisation } from "@/hooks/useOrganisation";
import { dayKey, toCalendarItems } from "@/lib/organisation";

type ShopItem = { id: string; name: string; quantity: string | null; category: string; checked: boolean; list_name: string };
type Note = { id: string; title: string | null; content: string; color: string; pinned: boolean; updated_at: string };
type TabKey = "jour" | "agenda" | "todo" | "courses" | "notes";

const SHOP_CATS = ["fruits/légumes", "épicerie", "frais", "hygiène", "maison", "autre"];
const NOTE_COLORS = ["ivoire", "rose", "bleu", "vert", "jaune"];
const COLOR_CLASS: Record<string, string> = {
  ivoire: "bg-note-ivoire",
  rose: "bg-note-rose",
  bleu: "bg-note-bleu",
  vert: "bg-note-vert",
  jaune: "bg-note-jaune",
};

/* ---------------- Petits éléments de style partagés ---------------- */
const Panel = ({ className = "", children }: { className?: string; children: React.ReactNode }) => (
  <div className={`rounded-[1.5rem] border border-border/70 bg-card p-4 shadow-[0_10px_30px_-22px_hsl(var(--night)/0.35)] ${className}`}>
    {children}
  </div>
);

const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-2 mt-1 px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground first-letter:uppercase">
    {children}
  </p>
);

const Empty = ({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) => (
  <div className="flex flex-col items-center px-6 py-10 text-center">
    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary">
      <Icon className="h-6 w-6 text-primary-dark" aria-hidden="true" />
    </span>
    <p className="mt-4 text-[15px] font-semibold text-foreground">{title}</p>
    <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted-foreground">{text}</p>
  </div>
);

/* ---------------- PAGE ---------------- */
export default function Organisation() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<TabKey>(params.get("onglet") === "agenda" ? "agenda" : "jour");
  const [courses, setCourses] = useState<number | null>(null);
  const [target, setTarget] = useState<EventTarget | null>(null);
  const [revision, setRevision] = useState(0);
  const { data, isError, refetch, changed } = useOrganisation(user?.id);

  const refreshCourses = useCallback(async () => {
    if (!user) return;
    const { count, error } = await supabase.from("shopping_items").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("checked", false);
    setCourses(error ? null : count ?? 0);
  }, [user]);

  useEffect(() => { void refreshCourses(); }, [refreshCourses]);

  if (!user) return null;

  const today = dayKey(new Date());
  const items = data && !isError ? toCalendarItems(data.events, data.appointments) : null;
  const todo = data && !isError ? data.todos.filter((t) => !t.done).length : null;
  const todayCount = items?.filter((i) => i.date === today).length ?? null;
  const now = format(new Date(), "HH:mm");
  const next = items?.find((i) => i.date > today || (i.date === today && (!i.time || i.time >= now))) ?? null;

  const tiles: { key: TabKey; value: number | string; label: string }[] = [
    { key: "agenda", value: todayCount ?? "–", label: "rendez-vous aujourd'hui" },
    { key: "todo", value: todo ?? "–", label: (todo ?? 0) > 1 ? "choses à faire" : "chose à faire" },
    { key: "courses", value: courses ?? "–", label: (courses ?? 0) > 1 ? "articles à acheter" : "article à acheter" },
  ];

  const loadState = isError ? (
    <div role="alert" className="rounded-3xl border border-border/70 bg-card px-4 py-8 text-center">
      <p className="text-sm">Impossible de charger ton agenda et tes tâches.</p>
      <Button variant="outline" onClick={() => void refetch()} className="mt-3 rounded-full">Réessayer</Button>
    </div>
  ) : (
    <p role="status" className="py-8 text-center text-sm text-muted-foreground">Chargement…</p>
  );
  const ready = !isError && data ? data : null;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 pb-44 pt-6">
        {/* En-tête */}
        <header className="relative overflow-hidden rounded-[2rem] bg-night px-5 pb-5 pt-6 text-night-foreground">
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/25 blur-3xl" aria-hidden="true" />
          <p className="font-wide text-[11px] font-bold uppercase tracking-[0.22em] text-primary">Organisation</p>
          <h1 className="mt-2 font-wide text-[clamp(1.55rem,6.6vw,2.4rem)] font-bold uppercase leading-[1] tracking-[-0.01em]">
            Ta maison
            <span className="block text-primary">en un coup d'œil.</span>
          </h1>

          <div className="mt-5 grid grid-cols-3 gap-2">
            {tiles.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`rounded-2xl border px-3 py-3 text-left transition-colors ${
                  tab === t.key ? "border-primary/60 bg-night-foreground/10" : "border-night-foreground/15 hover:bg-night-foreground/5"
                }`}
              >
                <span className="block font-wide text-[22px] font-bold leading-none">{t.value}</span>
                <span className="mt-1.5 block text-[11.5px] leading-tight text-night-foreground/70">{t.label}</span>
              </button>
            ))}
          </div>

          {next && (
            <button
              onClick={() => setTab("agenda")}
              className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-night-foreground/10 px-3 py-2.5 text-left"
            >
              <Calendar className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] uppercase tracking-[0.16em] text-night-foreground/60">Prochain rendez-vous</span>
                <span className="block truncate text-sm font-medium">
                  {next.title} <span className="font-normal text-night-foreground/70">· {dayTitle(next.date).toLocaleLowerCase("fr")}{next.time ? ` · ${next.time}` : ""}</span>
                </span>
              </span>
            </button>
          )}
        </header>

        <Button onClick={() => setTarget({ date: today })} className="mt-4 h-12 w-full rounded-full text-[15px]">
          <Plus className="mr-1.5 h-5 w-5" />Ajouter un événement
        </Button>

        <RemindersToggle userId={user.id} />

        <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)} className="w-full">
          <TabsList className="mb-5 grid h-auto w-full grid-cols-5 rounded-full bg-muted p-1">
            {([
              ["jour", Sun, "Ma journée"],
              ["agenda", Calendar, "Agenda"],
              ["todo", CheckSquare, "À faire"],
              ["courses", ShoppingCart, "Courses"],
              ["notes", StickyNote, "Notes"],
            ] as const).map(([v, Icon, label]) => (
              <TabsTrigger
                key={v}
                value={v}
                className="flex flex-col gap-0.5 rounded-full px-1 py-1.5 text-[11.5px] data-[state=active]:bg-card data-[state=active]:shadow-sm sm:flex-row sm:gap-1.5 sm:text-sm"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="jour">
            <DayPlanner userId={user.id} revision={revision} onChange={() => void changed()}
              onEditEvent={(id) => { const event = ready?.events.find((e) => e.id === id); if (event) setTarget({ event }); }} />
          </TabsContent>
          <TabsContent value="agenda">{ready ? <CalendarTab data={ready} onOpen={setTarget} onChanged={changed} /> : loadState}</TabsContent>
          <TabsContent value="todo">{ready ? <TasksTab userId={user.id} data={ready} onChanged={changed} /> : loadState}</TabsContent>
          <TabsContent value="courses"><CoursesTab userId={user.id} onChange={refreshCourses} /></TabsContent>
          <TabsContent value="notes"><NotesTab userId={user.id} /></TabsContent>
        </Tabs>

        <EventDialog userId={user.id} target={target} items={items ?? []} members={ready?.members ?? []}
          onClose={() => setTarget(null)}
          onSaved={async () => { await changed(); setRevision((r) => r + 1); }} />
      </div>
    </div>
  );
}

/* ---------------- REMINDERS TOGGLE ---------------- */
function RemindersToggle({ userId }: { userId: string }) {
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from("profiles").select("reminders_enabled").eq("user_id", userId).single().then(({ data }) => {
      setEnabled(data?.reminders_enabled !== false);
      setLoading(false);
    });
  }, [userId]);

  const toggle = async (v: boolean) => {
    setEnabled(v);
    const { error } = await supabase.from("profiles").update({ reminders_enabled: v }).eq("user_id", userId);
    if (error) { toast.error("Impossible de mettre à jour"); setEnabled(!v); return; }
    toast.success(v ? "Rappels activés 🔔" : "Rappels désactivés");
  };

  if (loading) return <div className="h-4" />;
  return (
    <div className="my-4 flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary">
          <Bell className="h-4 w-4 text-primary-dark" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium">Rappels e-mail et notifications</p>
          <p className="text-xs text-muted-foreground">Rendez-vous : la veille · Tâches : le matin</p>
        </div>
      </div>
      <Switch checked={enabled} onCheckedChange={toggle} aria-label="Rappels" />
    </div>
  );
}

/* ---------------- COURSES ---------------- */
function CoursesTab({ userId, onChange }: { userId: string; onChange: () => void }) {
  const [items, setItems] = useState<ShopItem[]>([]);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [category, setCategory] = useState("autre");

  const load = async () => {
    const { data } = await supabase.from("shopping_items").select("*").eq("user_id", userId).order("checked").order("category").order("created_at", { ascending: false });
    setItems((data as any) || []);
    onChange();
  };
  useEffect(() => { load(); }, [userId]);

  const add = async () => {
    if (!name) return;
    const { error } = await supabase.from("shopping_items").insert({ user_id: userId, name, quantity: quantity || null, category });
    if (error) return toast.error(error.message);
    setName(""); setQuantity("");
    load();
  };
  const toggle = async (it: ShopItem) => {
    await supabase.from("shopping_items").update({ checked: !it.checked }).eq("id", it.id);
    load();
  };
  const remove = async (id: string) => {
    await supabase.from("shopping_items").delete().eq("id", id);
    load();
  };
  const clearChecked = async () => {
    await supabase.from("shopping_items").delete().eq("user_id", userId).eq("checked", true);
    load();
    toast.success("Articles cochés retirés");
  };

  const grouped = items.reduce<Record<string, ShopItem[]>>((acc, it) => {
    (acc[it.category] ||= []).push(it); return acc;
  }, {});
  const left = items.filter((i) => !i.checked).length;

  return (
    <div className="space-y-5">
      <Panel className="space-y-3">
        <div className="flex items-center gap-2">
          <Input placeholder="Ajouter un article…" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} className="h-11 flex-1 rounded-full bg-background" />
          <Input placeholder="Qté" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="h-11 w-16 rounded-full bg-background text-center" aria-label="Quantité" />
          <Button onClick={add} size="icon" className="h-11 w-11 shrink-0 rounded-full" aria-label="Ajouter"><Plus className="h-5 w-5" /></Button>
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]">
          {SHOP_CATS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs capitalize transition-colors ${
                category === c ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </Panel>

      {items.length > 0 && (
        <div className="flex items-center justify-between px-1">
          <p className="text-sm text-muted-foreground">{left === 0 ? "Tout est dans le panier 🎉" : `${left} article${left > 1 ? "s" : ""} à prendre`}</p>
          {items.some((i) => i.checked) && (
            <Button variant="ghost" size="sm" onClick={clearChecked} className="h-8 rounded-full text-xs">Retirer les cochés</Button>
          )}
        </div>
      )}

      {items.length === 0 && (
        <Empty icon={ShoppingCart} title="Ta liste est vide" text="Ajoute au fil de la semaine, coche au magasin. Plus besoin de tout retenir." />
      )}
      {Object.entries(grouped).map(([cat, its]) => (
        <section key={cat}>
          <SectionLabel>{cat}</SectionLabel>
          <Panel className="divide-y divide-border/70 p-0">
            {its.map((it) => (
              <div key={it.id} className={`flex items-center gap-3 px-4 py-2.5 ${it.checked ? "opacity-50" : ""}`}>
                <Checkbox checked={it.checked} onCheckedChange={() => toggle(it)} className="h-5 w-5 rounded-full" aria-label={it.name} />
                <div className="min-w-0 flex-1">
                  <span className={`text-[15px] ${it.checked ? "line-through" : ""}`}>{it.name}</span>
                  {it.quantity && <span className="ml-2 text-xs text-muted-foreground">× {it.quantity}</span>}
                </div>
                <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground" onClick={() => remove(it.id)} aria-label="Supprimer"><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </Panel>
        </section>
      ))}
    </div>
  );
}

/* ---------------- NOTES ---------------- */
function NotesTab({ userId }: { userId: string }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [editing, setEditing] = useState<Note | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [color, setColor] = useState("ivoire");

  const load = async () => {
    const { data } = await supabase.from("organisation_notes").select("*").eq("user_id", userId).order("pinned", { ascending: false }).order("updated_at", { ascending: false });
    setNotes((data as any) || []);
  };
  useEffect(() => { load(); }, [userId]);

  const save = async () => {
    if (!content.trim() && !title.trim()) return;
    if (editing) {
      await supabase.from("organisation_notes").update({ title: title || null, content, color }).eq("id", editing.id);
    } else {
      await supabase.from("organisation_notes").insert({ user_id: userId, title: title || null, content, color });
    }
    setEditing(null); setTitle(""); setContent(""); setColor("ivoire");
    load();
  };
  const startEdit = (n: Note) => {
    setEditing(n); setTitle(n.title || ""); setContent(n.content); setColor(n.color);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const cancel = () => { setEditing(null); setTitle(""); setContent(""); setColor("ivoire"); };
  const remove = async (id: string) => { await supabase.from("organisation_notes").delete().eq("id", id); load(); };
  const togglePin = async (n: Note) => {
    await supabase.from("organisation_notes").update({ pinned: !n.pinned }).eq("id", n.id);
    load();
  };

  return (
    <div className="space-y-5">
      <div className={`space-y-3 rounded-[1.5rem] border border-border/70 p-4 ${COLOR_CLASS[color]}`}>
        <p className="text-sm font-semibold">{editing ? "Modifier la note" : "Nouvelle note"}</p>
        <Input placeholder="Titre (optionnel)" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-full border-border/60 bg-card/70" />
        <div className="flex items-start gap-2">
          <Textarea placeholder="Écris ici…" value={content} onChange={(e) => setContent(e.target.value)} rows={4} className="rounded-2xl border-border/60 bg-card/70" />
          <VoiceDictationButton onText={(t) => setContent(content ? `${content} ${t}` : t)} label="Dicter la note" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {NOTE_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={`h-7 w-7 rounded-full border border-border ${COLOR_CLASS[c]} ${color === c ? "ring-2 ring-foreground ring-offset-2 ring-offset-card" : ""}`}
                aria-label={`Couleur ${c}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {editing && <Button variant="ghost" onClick={cancel} className="rounded-full">Annuler</Button>}
            <Button onClick={save} className="rounded-full px-5">{editing ? "Enregistrer" : "Ajouter"}</Button>
          </div>
        </div>
      </div>

      {notes.length === 0 && (
        <Empty icon={StickyNote} title="Aucune note pour l'instant" text="Les codes, les tailles, les idées cadeaux… tout ce qu'on cherche au mauvais moment." />
      )}
      <div className="columns-1 gap-3 sm:columns-2 [&>*]:mb-3">
        {notes.map((n) => (
          <div key={n.id} className={`break-inside-avoid rounded-[1.25rem] border border-border/70 p-4 ${COLOR_CLASS[n.color] || COLOR_CLASS.ivoire}`}>
            <div className="mb-1 flex items-start justify-between gap-2">
              <p className="text-[15px] font-semibold leading-snug">{n.title || "Sans titre"}</p>
              <div className="-mr-2 -mt-1 flex">
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => togglePin(n)} aria-label={n.pinned ? "Détacher" : "Épingler"}>
                  <Pin className={`h-3.5 w-3.5 ${n.pinned ? "fill-current" : ""}`} />
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => remove(n.id)} aria-label="Supprimer"><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
            <button type="button" className="block w-full text-left" onClick={() => startEdit(n)}>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">{n.content}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">{format(parseISO(n.updated_at), "d MMM yyyy", { locale: fr })}</p>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
