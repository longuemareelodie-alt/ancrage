import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFamilyData } from "@/hooks/useFamilyData";
import { searchFamily, type FamilyData, type SearchResult } from "@/lib/familyOverview";
import { upcomingHealth } from "@/lib/health";
import { dayKey, type AgendaEvent, type HealthAppointment } from "@/lib/organisation";

const card = "rounded-3xl border border-border/70 bg-card p-4";

/** Prochains rendez-vous du compte, lus dans la santé et dans l'agenda existant. */
export function NextAppointments() {
  const { user } = useAuth();
  const { data, isError, refetch } = useQuery({
    queryKey: ["health-upcoming", user?.id],
    enabled: !!user?.id,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
    queryFn: async () => {
      const [appointments, events, members] = await Promise.all([
        supabase.from("appointments").select("id, title, appointment_at, location, profile_id").eq("user_id", user!.id)
          .gte("appointment_at", new Date().toISOString()).order("appointment_at").limit(20),
        supabase.from("agenda_events").select("*").eq("user_id", user!.id).eq("category", "santé")
          .gte("event_date", dayKey(new Date())).order("event_date").limit(20),
        supabase.from("family_medical_profiles").select("id, first_name").eq("user_id", user!.id),
      ]);
      const error = appointments.error ?? events.error ?? members.error;
      if (error) throw error;
      return {
        items: upcomingHealth((events.data ?? []) as AgendaEvent[], (appointments.data ?? []) as HealthAppointment[]),
        members: members.data ?? [],
      };
    },
  });

  return (
    <section aria-label="Prochains rendez-vous" className={card}>
      <h2 className="mb-2 text-base font-semibold">Prochains rendez-vous</h2>
      {isError ? (
        <p role="alert" className="text-sm">Impossible de charger les rendez-vous.
          <button type="button" onClick={() => void refetch()} className="ml-2 font-semibold underline">Réessayer</button>
        </p>
      ) : !data ? (
        <p role="status" className="text-sm text-muted-foreground">Chargement…</p>
      ) : data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun rendez-vous santé prévu.</p>
      ) : (
        <ul className="divide-y divide-border/70">
          {data.items.slice(0, 3).map((i) => {
            const who = data.members.find((m) => m.id === i.profileId)?.first_name;
            return (
              <li key={i.key}>
                <Link to={i.kind === "rdv" ? `/sante/rendez-vous?rdv=${i.id}` : "/organisation?onglet=agenda"} className="block py-2">
                  <span className="block text-sm font-semibold">{i.title}</span>
                  <span className="block text-xs text-muted-foreground first-letter:uppercase">
                    {format(parseISO(i.date), "EEEE d MMMM", { locale: fr })}{i.time ? ` à ${i.time}` : ""}{who ? ` · pour ${who}` : ""}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Link to="/organisation?onglet=agenda" className="mt-2 inline-block text-xs font-semibold underline">Voir dans le calendrier</Link>
    </section>
  );
}

/** Seules les informations de santé : ni coffre administratif, ni contacts, ni agenda non médical. */
export function healthSearch(data: FamilyData, past: FamilyData["appointments"], query: string): SearchResult[] {
  const known = new Set(data.appointments.map((a) => a.id));
  return searchFamily({
    ...data,
    vault: [],
    contacts: [],
    events: data.events.filter((e) => e.category === "santé"),
    appointments: [...data.appointments, ...past.filter((a) => a.user_id === data.uid && !known.has(a.id))],
  }, query).map((r) => ({
    ...r,
    to: r.to === "/sante/rendez-vous" ? `/sante/rendez-vous?rdv=${r.key.slice(1)}`
      : r.to === "/organisation" ? "/organisation?onglet=agenda" : r.to,
  }));
}

function Results({ query }: { query: string }) {
  const { user } = useAuth();
  const family = useFamilyData();
  const past = useQuery({
    queryKey: ["health-past", user?.id],
    enabled: !!user?.id,
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from("appointments").select("id, user_id, profile_id, title, appointment_at, location, notes")
        .eq("user_id", user!.id).lt("appointment_at", new Date().toISOString()).order("appointment_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return data as FamilyData["appointments"];
    },
  });

  if (family.isError || past.isError) {
    return (
      <p role="alert" className="text-sm">Recherche impossible pour le moment.
        <Button variant="link" onClick={() => { void family.refetch(); void past.refetch(); }}>Réessayer</Button>
      </p>
    );
  }
  if (!family.data || !past.data) return <p role="status" className="mt-2 text-sm text-muted-foreground">Recherche…</p>;
  const results = healthSearch(family.data, past.data, query);
  return (
    <>
      {family.data.sharedUnavailable && <p className="mt-2 text-xs text-muted-foreground">Les informations partagées avec toi ne sont pas disponibles pour le moment.</p>}
      {results.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Rien trouvé dans les informations auxquelles tu as accès.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border/70">
          {results.slice(0, 20).map((r) => (
            <li key={r.key}>
              <Link to={r.to} className="block py-2">
                <span className="block break-words text-sm font-semibold">{r.label}</span>
                <span className="block break-words text-xs text-muted-foreground">
                  {[r.group, r.who && `pour ${r.who}`, r.shared && "partagé avec toi", r.detail].filter(Boolean).join(" · ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function HealthSearch() {
  const [query, setQuery] = useState("");
  return (
    <section aria-label="Retrouver une information" className={card}>
      <h2 className="mb-2 text-base font-semibold">Retrouver une information</h2>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <Input type="search" aria-label="Chercher dans la santé" placeholder="Traitement, vaccin, rendez-vous…"
          value={query} onChange={(e) => setQuery(e.target.value)} className="rounded-full pl-9" />
      </div>
      {query.trim().length >= 2 && <Results query={query} />}
    </section>
  );
}
