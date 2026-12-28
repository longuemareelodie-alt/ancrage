import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { emitPulseChange } from "@/lib/pulseBus";
import { dayKey, shiftDay, type AgendaEvent, type HealthAppointment, type Todo } from "@/lib/organisation";

export type PlannerDay = { day: string; light_day: boolean; priorities: unknown };
export type OrganisationData = {
  events: AgendaEvent[];
  appointments: HealthAppointment[];
  todos: Todo[];
  planner: PlannerDay[];
  members: { id: string; first_name: string }[];
};

const PAGE = 1000;
async function allRows<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await read(out.length, out.length + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

async function fetchOrganisation(uid: string): Promise<OrganisationData> {
  const today = dayKey(new Date());
  const [events, appointments, todos, planner, members] = await Promise.all([
    allRows<AgendaEvent>((a, b) => supabase.from("agenda_events").select("*").eq("user_id", uid).order("event_date").order("id").range(a, b)),
    allRows<HealthAppointment>((a, b) => supabase.from("appointments").select("id, title, appointment_at, location, profile_id").eq("user_id", uid).order("appointment_at").order("id").range(a, b)),
    allRows<Todo>((a, b) => supabase.from("todo_items").select("*").eq("user_id", uid).order("created_at", { ascending: false }).order("id").range(a, b)),
    allRows<PlannerDay>((a, b) => supabase.from("daily_planner").select("day, light_day, priorities").eq("user_id", uid).gte("day", today).lte("day", shiftDay(today, 6)).order("day").range(a, b)),
    allRows<{ id: string; first_name: string }>((a, b) => supabase.from("family_medical_profiles").select("id, first_name").eq("user_id", uid).order("created_at").order("id").range(a, b)),
  ]);
  return { events, appointments, todos, planner, members };
}

export function useOrganisation(userId: string | undefined) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["organisation", userId],
    queryFn: () => fetchOrganisation(userId!),
    enabled: !!userId,
    refetchOnMount: "always",
  });
  /** Après toute écriture : relire, et prévenir « Aujourd'hui » et le copilote. */
  const changed = useCallback(async () => {
    await client.invalidateQueries({ queryKey: ["organisation", userId] });
    emitPulseChange();
  }, [client, userId]);
  return { ...query, changed };
}
