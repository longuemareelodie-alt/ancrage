/** Confort, Copilote, rappels par e-mail et réinitialisation, dans les Réglages. */
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useCopilotProfile } from "@/hooks/useCopilotProfile";
import { supabase } from "@/integrations/supabase/client";
import { MUTABLE_SUGGESTIONS, type CopilotPreferences } from "@/lib/copilotProfile";
import { resetPreferences, saveInterfacePrefs, useInterfacePrefs, type InterfacePrefs } from "@/lib/interfacePrefs";

const section = "mb-6 rounded-2xl border border-border bg-card p-5 shadow-sm";
const chip = (on: boolean) =>
  `min-h-11 rounded-full border px-4 text-sm font-medium ${on ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"}`;
const failed = () => toast.error("Ce réglage n'a pas pu être enregistré. Réessaie dans un instant.");

function Choice<T extends string | number | null>({ label, hint, value, options, onChange }: {
  label: string; hint?: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="mt-4">
      <p className="text-sm font-medium text-foreground">{label}</p>
      {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      <div role="radiogroup" aria-label={label} className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className={chip(value === o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toggle({ id, label, hint, checked, disabled, onChange }: {
  id: string; label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div className="mt-3 flex min-h-11 items-center gap-3">
      <label htmlFor={id} className="min-w-0 flex-1 text-sm text-foreground">
        {label}
        {hint && <span className="block text-xs leading-relaxed text-muted-foreground">{hint}</span>}
      </label>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </div>
  );
}

function Display({ uid }: { uid: string }) {
  const prefs = useInterfacePrefs();
  const save = (patch: Partial<InterfacePrefs>) => void saveInterfacePrefs(uid, patch).catch(failed);
  return (
    <section className={section} aria-labelledby="comfort-title">
      <h2 id="comfort-title" className="text-lg font-semibold text-foreground">Lecture et confort</h2>
      <p className="mt-1 text-sm text-muted-foreground">Suivent ton compte sur téléphone, tablette et ordinateur.</p>
      <Choice label="Taille du texte" value={prefs.textSize} onChange={(textSize) => save({ textSize })}
        options={[{ value: "normal", label: "Normale" }, { value: "large", label: "Grande" }, { value: "xlarge", label: "Très grande" }]} />
      <Toggle id="contrast" label="Contraste renforcé" hint="Textes gris plus foncés, contours plus visibles." checked={prefs.contrast} onChange={(contrast) => save({ contrast })} />
      <Toggle id="motion" label="Réduire les animations" hint="Les écrans et les boutons ne bougent presque plus." checked={prefs.reduceMotion} onChange={(reduceMotion) => save({ reduceMotion })} />
    </section>
  );
}

function Copilot() {
  const { profile, savePreferences, loading, error } = useCopilotProfile();
  const prefs = profile.preferences;
  const muted = prefs.muted ?? [];
  const save = (patch: Partial<CopilotPreferences>) => void savePreferences({ ...prefs, ...patch }).catch(failed);

  return (
    <section className={section} aria-labelledby="copilot-title">
      <h2 id="copilot-title" className="text-lg font-semibold text-foreground">Mon Copilote</h2>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-muted-foreground">Ces préférences ne se chargent pas. Recharge la page.</p>
      ) : loading ? (
        <p role="status" className="mt-2 text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <>
          <Choice label="Niveau de détail" hint="« L'essentiel » montre l'action, le reste s'ouvre à la demande. « Avec explications » ajoute le pourquoi."
            value={prefs.guidance} onChange={(guidance) => save({ guidance })}
            options={[{ value: "essentiel", label: "L'essentiel" }, { value: "contexte", label: "Avec explications" }]} />
          <Choice label="Ton des suggestions" hint="« Direct » retire les formules d'encouragement. Les consignes de sécurité restent affichées."
            value={prefs.tone ?? "doux"} onChange={(tone) => save({ tone: tone === "direct" ? "direct" : undefined })}
            options={[{ value: "doux", label: "Doux" }, { value: "direct", label: "Direct" }]} />
          <Choice label="Temps disponible" hint="Le Copilote ne propose que ce qui tient dans ce temps." value={prefs.availableMinutes}
            onChange={(availableMinutes) => save({ availableMinutes })}
            options={[{ value: null, label: "Libre" }, ...[5, 10, 20, 30, 60].map((m) => ({ value: m as number | null, label: `${m} min` }))]} />
          <p className="mt-5 text-sm font-medium text-foreground">Suggestions proposées</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Éteindre une ligne retire la suggestion, pas les informations. Tes rendez-vous, tâches et priorités restent proposés.
          </p>
          {MUTABLE_SUGGESTIONS.map((s) => (
            <Toggle key={s.id} id={`suggest-${s.id}`} label={s.label} checked={!muted.includes(s.id)}
              onChange={(on) => save({ muted: on ? muted.filter((x) => x !== s.id) : [...muted, s.id] })} />
          ))}
        </>
      )}
    </section>
  );
}

function EmailReminders({ uid }: { uid: string }) {
  const client = useQueryClient();
  const queryKey = ["reminders-enabled", uid];
  const { data, isError } = useQuery({
    queryKey,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("reminders_enabled").eq("user_id", uid).maybeSingle();
      if (error) throw error;
      return data?.reminders_enabled !== false;
    },
  });
  const toggle = async (on: boolean) => {
    client.setQueryData(queryKey, on);
    const { error } = await supabase.from("profiles").update({ reminders_enabled: on }).eq("user_id", uid);
    if (error) { client.setQueryData(queryKey, !on); failed(); }
  };
  return (
    <section className={section} aria-labelledby="email-title">
      <h2 id="email-title" className="text-lg font-semibold text-foreground">Rappels par e-mail</h2>
      {isError ? (
        <p role="alert" className="mt-2 text-sm text-muted-foreground">Ce réglage ne se charge pas. Recharge la page.</p>
      ) : (
        <Toggle id="email-reminders" label="Rappels de l'agenda et des tâches" hint="Le délai se choisit sur chaque événement ou tâche."
          checked={data ?? false} disabled={data === undefined} onChange={(v) => void toggle(v)} />
      )}
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        Cet interrupteur n'arrête pas les e-mails de rendez-vous de santé ni de traitements. Pour un traitement, choisis « Terminer le suivi » dans Santé.
      </p>
    </section>
  );
}

function Reset({ uid }: { uid: string }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const reset = async () => {
    setBusy(true);
    try {
      await resetPreferences(uid);
      await client.invalidateQueries({ queryKey: ["copilot-profile", uid] });
      toast.success("Préférences d'origine rétablies");
    } catch {
      failed();
    }
    setBusy(false);
  };
  return (
    <section className={section} aria-labelledby="reset-title">
      <h2 id="reset-title" className="text-lg font-semibold text-foreground">Réinitialiser mes préférences</h2>
      <p className="mt-1 text-sm text-muted-foreground">Tes informations personnelles ne sont pas modifiées.</p>
      <AlertDialog>
        <AlertDialogTrigger disabled={busy} className={`mt-4 ${chip(false)}`}>Réinitialiser</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revenir aux préférences d'origine ?</AlertDialogTitle>
            <AlertDialogDescription>
              Remis à zéro : lecture et confort, menu, raccourcis, accueil et Copilote. Les modules rangés du Menu et les
              suggestions éteintes reviennent. Conservés : tes espaces choisis, tes rappels et toutes tes données.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void reset()}>Confirmer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

export default function ComfortSettings() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <Display uid={user.id} />
      <Copilot />
      <EmailReminders uid={user.id} />
      <Reset uid={user.id} />
    </>
  );
}
