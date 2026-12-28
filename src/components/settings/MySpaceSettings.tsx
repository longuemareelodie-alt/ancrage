/** « Mon espace » : modules du menu, raccourcis et accueil. */
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { SHORTCUTS, moveShortcut, shortcutsFor } from "@/data/shortcuts";
import { MENU_MODULES, saveInterfacePrefs, useInterfacePrefs, type InterfacePrefs } from "@/lib/interfacePrefs";

const box = "rounded-[20px] border border-border/70 bg-card px-4 py-4";
const icon = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground disabled:opacity-30";

export default function MySpaceSettings() {
  const { user } = useAuth();
  const prefs = useInterfacePrefs();
  const chosen = shortcutsFor(prefs.shortcuts);
  const ids = chosen.map((s) => s.id);
  const others = SHORTCUTS.filter((s) => !ids.includes(s.id));

  const save = async (patch: Partial<InterfacePrefs>) => {
    if (!user) return;
    try {
      await saveInterfacePrefs(user.id, patch);
    } catch {
      toast({ description: "Ce réglage n'a pas pu être enregistré. Réessaie dans un instant." });
    }
  };

  const row = (id: string, label: string, hint: string, checked: boolean, onChange: (on: boolean) => void) => (
    <div className="flex min-h-11 items-center gap-3 py-1.5">
      <label htmlFor={id} className="min-w-0 flex-1 text-sm text-foreground">
        {label}
        {hint && <span className="block text-xs leading-relaxed text-muted-foreground">{hint}</span>}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );

  return (
    <div className="space-y-5 pt-6">
      <section aria-labelledby="menu-title" className={box}>
        <h2 id="menu-title" className="text-sm font-semibold text-foreground">Mon menu</h2>
        <p className="mb-2 mt-1 text-xs leading-relaxed text-muted-foreground">
          Un module éteint disparaît du Menu. Pour Santé, Autonomie et Business, Nanãh ne le propose plus non plus.
          Tes rendez-vous et tâches restent proposés. Rien n'est supprimé : la recherche et « Tous mes espaces » y mènent toujours.
        </p>
        {MENU_MODULES.map((m) => (
          <div key={m.id}>
            {row(`menu-${m.id}`, m.label, "", !prefs.hiddenMenu.includes(m.id), (on) =>
              void save({ hiddenMenu: on ? prefs.hiddenMenu.filter((x) => x !== m.id) : [...prefs.hiddenMenu, m.id] }))}
          </div>
        ))}
      </section>

      <section aria-labelledby="shortcuts-title" className={box}>
        <h2 id="shortcuts-title" className="text-sm font-semibold text-foreground">Mes raccourcis</h2>
        <p className="mb-2 mt-1 text-xs leading-relaxed text-muted-foreground">
          Dans cet ordre sous le bouton « + » (hors écrans Famille et Autonomie). Une fois modifiés, ils apparaissent aussi sur l'accueil.
        </p>
        <ol>
          {chosen.map((s, i) => (
            <li key={s.id} className="flex items-center gap-1">
              <span className="min-w-0 flex-1 text-sm text-foreground">{s.label}</span>
              <button type="button" className={icon} disabled={i === 0} aria-label={`Monter : ${s.label}`} onClick={() => void save({ shortcuts: moveShortcut(ids, s.id, -1) })}><ArrowUp className="h-4 w-4" /></button>
              <button type="button" className={icon} disabled={i === chosen.length - 1} aria-label={`Descendre : ${s.label}`} onClick={() => void save({ shortcuts: moveShortcut(ids, s.id, 1) })}><ArrowDown className="h-4 w-4" /></button>
              <button type="button" className={icon} disabled={chosen.length === 1} aria-label={`Retirer : ${s.label}`} onClick={() => void save({ shortcuts: ids.filter((x) => x !== s.id) })}><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ol>
        {others.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {others.map((s) => (
              <button key={s.id} type="button" aria-label={`Ajouter le raccourci : ${s.label}`} onClick={() => void save({ shortcuts: [...ids, s.id] })}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border border-dashed border-border px-3 text-xs font-medium text-foreground">
                <Plus className="h-3.5 w-3.5" />{s.label}
              </button>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="home-title" className={box}>
        <h2 id="home-title" className="mb-1 text-sm font-semibold text-foreground">Mon accueil</h2>
        {row("home-adapted", "Adapter l'accueil à mes espaces", "Les repères des espaces rangés sont masqués, et tes espaces actifs sont à portée de main.", prefs.homeAdapted, (on) => void save({ homeAdapted: on }))}
        {row("home-quiet", "Accueil sans phrases", "Masque la phrase du jour et les mots doux.", prefs.quietHome, (on) => void save({ quietHome: on }))}
      </section>
    </div>
  );
}
