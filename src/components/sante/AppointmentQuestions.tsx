import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { appendQuestion, appointmentQuestions, difficultNights, readWellbeing } from "@/lib/health";
import { dayKey, shiftDay } from "@/lib/organisation";

type Props = {
  userId: string;
  appointment: { id: string; notes: string | null; profile_id: string | null };
  onSaved: () => void | Promise<void>;
};

/** Propositions à choisir : rien n'entre dans les notes sans un geste. */
export default function AppointmentQuestions({ userId, appointment, onSaved }: Props) {
  const profileId = appointment.profile_id;
  const { data, isError } = useQuery({
    queryKey: ["appointment-questions", userId, profileId],
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      const today = dayKey(new Date());
      // Uniquement les informations de la personne concernée par ce rendez-vous.
      let treatments = supabase.from("medications").select("name").eq("user_id", userId).eq("active", true);
      treatments = profileId ? treatments.eq("profile_id", profileId) : treatments.is("profile_id", null);
      const [meds, vaccines, profile] = await Promise.all([
        treatments.order("name"),
        profileId
          ? supabase.from("family_vaccinations").select("vaccine_name, next_due_date").eq("user_id", userId).eq("profile_id", profileId)
              .not("next_due_date", "is", null).lte("next_due_date", shiftDay(today, 60))
          : Promise.resolve({ data: [] as { vaccine_name: string; next_due_date: string | null }[], error: null }),
        profileId
          ? Promise.resolve({ data: null, error: null })
          : supabase.from("profiles").select("personalization_prefs").eq("user_id", userId).maybeSingle(),
      ]);
      const error = meds.error ?? vaccines.error ?? profile.error;
      if (error) throw error;
      return appointmentQuestions({
        treatments: (meds.data ?? []).map((m) => m.name),
        vaccines: (vaccines.data ?? []).map((v) => ({ name: v.vaccine_name, due: v.next_due_date! })),
        difficultNights: profileId ? 0 : difficultNights(readWellbeing(profile.data?.personalization_prefs).sleep, today),
      });
    },
  });

  const add = async (question: string) => {
    const { error } = await supabase.from("appointments").update({ notes: appendQuestion(appointment.notes, question) })
      .eq("id", appointment.id).eq("user_id", userId);
    if (error) return toast.error("Je n'ai pas pu ajouter la question.");
    toast.success("Ajoutée à tes notes");
    await onSaved();
  };

  return (
    <div className="mt-3 rounded-2xl border border-dashed border-primary/40 bg-secondary/40 p-3">
      <p className="text-xs font-semibold">Suggestions de Nanãh</p>
      <p className="mb-2 text-[11px] text-muted-foreground">
        À toi de choisir. Ce n'est ni un avis médical ni un diagnostic.
        {profileId ? " Les notes sont visibles par les proches autorisés à voir l'agenda de ce membre." : ""}
      </p>
      {isError && <p role="alert" className="text-xs">Suggestions indisponibles pour le moment.</p>}
      {!data && !isError && <p role="status" className="text-xs text-muted-foreground">Chargement…</p>}
      <ul className="space-y-1.5">
        {data?.map((q) => {
          const added = (appointment.notes ?? "").includes(`- ${q.text}`);
          return (
            <li key={q.text} className="flex items-center gap-2 rounded-xl bg-card px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-xs">{q.text}</span>
                <span className="block text-[10px] text-muted-foreground">{q.source}</span>
              </span>
              <button type="button" disabled={added} onClick={() => void add(q.text)} aria-label={`Ajouter la question : ${q.text}`}
                className="min-h-9 shrink-0 rounded-full border border-border px-3 text-xs font-semibold disabled:opacity-50">
                {added ? "Ajoutée" : "Ajouter"}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
