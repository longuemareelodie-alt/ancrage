import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { bannerDismissKey, useActiveSpaces } from "@/lib/spaces";
import { supabase } from "@/integrations/supabase/client";
import { missingProfileSteps } from "@/lib/onboardingSteps";

/** Comptes existants : on propose, on n'impose jamais. « Plus tard » est retenu. */
const PersonalizeBanner = () => {
  const { user } = useAuth();
  const { personalized, uid } = useActiveSpaces();
  const [dismissed, setDismissed] = useState(true);
  const [missing, setMissing] = useState<number | null>(null);

  // Personnalisation progressive : on propose seulement ce qui manque encore.
  useEffect(() => {
    if (!user) return;
    let alive = true;
    void supabase
      .from("profiles")
      .select("preferred_needs, challenges, organization_goal, caregiver_role, address_style")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (alive && !error && data) setMissing(missingProfileSteps(data).length);
      });
    return () => { alive = false; };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    try {
      setDismissed(localStorage.getItem(bannerDismissKey(user.id)) === "1");
    } catch {
      setDismissed(false);
    }
  }, [user]);

  if (!user || uid !== user.id || dismissed) return null;
  const toComplete = missing ?? 0;
  if (personalized && toComplete === 0) return null;

  const later = () => {
    try { localStorage.setItem(bannerDismissKey(user.id), "1"); } catch { /* ignore */ }
    setDismissed(true);
  };

  return (
    <div className="mb-6 rounded-[20px] border border-primary/30 bg-primary/10 px-5 py-4">
      <p className="text-sm font-semibold text-foreground">Compléter mon profil, quand tu veux</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {toComplete > 0
          ? `${toComplete} petite${toComplete > 1 ? "s" : ""} question${toComplete > 1 ? "s" : ""} pour que Nanãh t'aide mieux. Ce que tu as déjà dit ne sera pas redemandé.`
          : "Quatre petites questions pour ne voir que ce dont tu as besoin. Rien n'est supprimé."}
      </p>
      <div className="mt-3 flex gap-2">
        <Link
          to={toComplete > 0 ? "/bienvenue?completer=1" : "/bienvenue?besoins=1&refaire=1"}
          className="rounded-full bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground"
        >
          Compléter
        </Link>
        <button onClick={later} className="rounded-full px-4 py-2.5 text-xs font-medium text-muted-foreground">
          Plus tard
        </button>
      </div>
    </div>
  );
};

export default PersonalizeBanner;
