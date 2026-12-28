import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Flower2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import PortraitFacts from "@/components/portrait/PortraitFacts";
import { usePortrait } from "@/hooks/usePortrait";
import { hideItem, showItem } from "@/lib/portrait";

type Portrait = {
  id: string;
  year: number;
  month: number;
  overcome: string;
  developing: string;
  new_strengths: string;
  becoming: string;
};

const MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

const formatMonth = (p: Portrait) => `${MONTHS[p.month - 1]} ${p.year}`;

const SectionCard = ({ title, text }: { title: string; text: string }) => (
  <div className="rounded-2xl bg-card p-5 shadow-soft border border-primary/10">
    <h3 className="text-base font-semibold text-foreground mb-2">{title}</h3>
    <p className="text-sm leading-relaxed text-foreground/85 whitespace-pre-line">{text}</p>
  </div>
);

/**
 * Relectures écrites auparavant par l'IA à partir du journal. Elles sont
 * conservées et consultables ; aucune nouvelle n'est créée ici.
 */
const PastReadings = () => {
  const { user } = useAuth();
  const { data: portrait, prefs, update, saving } = usePortrait();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data: readings, isError, refetch } = useQuery({
    queryKey: ["portrait-readings", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transformation_portraits")
        .select("id, year, month, overcome, developing, new_strengths, becoming")
        .eq("user_id", user!.id)
        .order("year", { ascending: false })
        .order("month", { ascending: false });
      if (error) throw error;
      return data as Portrait[];
    },
  });

  if (isError) {
    return (
      <p role="alert" className="mt-8 text-sm text-muted-foreground">
        Je n'ai pas pu relire tes anciennes relectures.{" "}
        <button type="button" onClick={() => void refetch()} className="font-medium underline">Réessayer</button>
      </p>
    );
  }
  // Attendre les choix d'affichage évite de montrer un instant une relecture masquée.
  if (!readings?.length || !portrait) return null;

  const keyOf = (p: Portrait) => `ai:${p.id}`;
  const visible = readings.filter((p) => !prefs.hidden.includes(keyOf(p)));
  const masked = readings.filter((p) => prefs.hidden.includes(keyOf(p)));
  const selected = visible.find((p) => p.id === selectedId) ?? visible[0];

  return (
    <details className="mt-8 border-t border-border/70 pt-6">
      <summary className="cursor-pointer text-base font-semibold text-foreground">
        Anciennes relectures ({readings.length})
      </summary>
      <p className="mt-3 inline-block rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
        Interprétation de l'IA
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        Écrites auparavant par une intelligence artificielle à partir de ton journal. Ce ne sont pas des
        faits, et elles ne comptent pas dans le portrait ci-dessus.
      </p>

      {visible.length > 1 && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {visible.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === selected?.id}
              onClick={() => setSelectedId(p.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium ${
                p.id === selected?.id ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"
              }`}
            >
              {formatMonth(p)}
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Relecture de {formatMonth(selected)}</p>
            <Button
              type="button" variant="ghost" size="sm" disabled={saving}
              onClick={() => void update((p) => hideItem(p, keyOf(selected))).catch(() => undefined)}
            >
              Masquer cette relecture
            </Button>
          </div>
          <SectionCard title="Ce que tu as surmonté ce mois-ci" text={selected.overcome} />
          <SectionCard title="Ce que tu es en train de développer" text={selected.developing} />
          <SectionCard title="Tes nouvelles forces" text={selected.new_strengths} />
          <SectionCard title="La femme que tu es en train de devenir" text={selected.becoming} />
        </div>
      )}

      {masked.map((p) => (
        <Button
          key={p.id} type="button" variant="ghost" size="sm" disabled={saving} className="mt-2"
          onClick={() => void update((prefs) => showItem(prefs, keyOf(p))).catch(() => undefined)}
        >
          Réafficher la relecture de {formatMonth(p)}
        </Button>
      ))}
    </details>
  );
};

const PortraitTransformation = () => (
  <div className="min-h-screen bg-background pb-16">
    <div className="mx-auto max-w-2xl px-5 py-6">
      <Link
        to="/moi"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Moi
      </Link>

      <div className="mt-5 text-center space-y-2">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Flower2 className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">Mon portrait</h1>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          Il évolue avec tes notes. Tu peux corriger ou masquer chaque information. Ton journal privé
          n'est pas lu.
        </p>
      </div>

      <div className="mt-6">
        <PortraitFacts />
      </div>

      <PastReadings />

      <div className="mt-6 text-center">
        <Link to="/livre-reconstruction" className="text-sm text-primary hover:underline">
          Voir mon Livre de Reconstruction
        </Link>
      </div>
    </div>
  </div>
);

export default PortraitTransformation;
