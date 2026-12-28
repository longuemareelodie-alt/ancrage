import { supabase } from "@/integrations/supabase/client";

export interface SharedFamilyProfile {
  id: string;
  user_id: string;
  first_name: string;
  nickname: string | null;
  relation: string;
  birth_date: string | null;
  avatar_url: string | null;
  blood_type: string;
  allergies: string;
  diagnoses: string;
  current_treatments: string;
  medical_history: string;
  doctor_name: string;
  doctor_phone: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  notes: string;
  diagnosis_tags: string[];
  interests: string[];
  sensitivities: string[];
  soothers: string[];
  preferences: string;
  communication_modes: string[];
  question_prefs: string[];
  answer_prefs: string[];
  picto_mode: string;
  picto_show_text: boolean;
  max_choices: number | null;
  /** Vrai seulement si la catégorie santé m'est ouverte pour ce membre. */
  health_shared: boolean;
}

const TEXT_FIELDS = [
  "relation", "blood_type", "allergies", "diagnoses", "current_treatments", "medical_history",
  "doctor_name", "doctor_phone", "emergency_contact_name", "emergency_contact_phone", "notes", "preferences",
] as const;
const LIST_FIELDS = [
  "diagnosis_tags", "interests", "sensitivities", "soothers", "communication_modes", "question_prefs", "answer_prefs",
] as const;

/** La RPC est la seule source des profils appartenant à un autre compte. */
export function normalizeSharedFamilyProfile(value: unknown): SharedFamilyProfile | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.user_id !== "string") return null;
  const result = {
    id: row.id,
    user_id: row.user_id,
    first_name: typeof row.first_name === "string" ? row.first_name : "",
    nickname: typeof row.nickname === "string" ? row.nickname : null,
    relation: "",
    birth_date: typeof row.birth_date === "string" ? row.birth_date : null,
    avatar_url: typeof row.avatar_url === "string" ? row.avatar_url : null,
    blood_type: "", allergies: "", diagnoses: "", current_treatments: "", medical_history: "",
    doctor_name: "", doctor_phone: "", emergency_contact_name: "", emergency_contact_phone: "",
    notes: "", preferences: "",
    diagnosis_tags: [], interests: [], sensitivities: [], soothers: [],
    communication_modes: [], question_prefs: [], answer_prefs: [],
    picto_mode: typeof row.picto_mode === "string" ? row.picto_mode : "parfois",
    picto_show_text: row.picto_show_text !== false,
    max_choices: typeof row.max_choices === "number" ? row.max_choices : null,
    // La RPC n'envoie les champs santé que si l'accès est accordé.
    health_shared: "allergies" in row,
  } as SharedFamilyProfile;
  for (const key of TEXT_FIELDS) {
    if (typeof row[key] === "string") result[key] = row[key] as never;
  }
  for (const key of LIST_FIELDS) {
    if (Array.isArray(row[key])) result[key] = row[key].filter((item): item is string => typeof item === "string") as never;
  }
  return result;
}

export async function listSharedFamilyProfiles(): Promise<SharedFamilyProfile[]> {
  const { data, error } = await supabase.rpc("get_shared_family_profiles");
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) return [];
  return data.map(normalizeSharedFamilyProfile).filter((profile): profile is SharedFamilyProfile => profile !== null);
}

/** Évite l'ancienne lecture globale : propre compte d'abord, puis RPC filtrée. */
export async function getOwnedOrSharedFamilyProfile<T>(
  userId: string,
  profileId: string,
): Promise<{ profile: T | null; isShared: boolean }> {
  const { data: owned, error } = await supabase
    .from("family_medical_profiles")
    .select("*")
    .eq("id", profileId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (owned) return { profile: owned as T, isShared: false };
  const shared = (await listSharedFamilyProfiles()).find((profile) => profile.id === profileId) ?? null;
  return { profile: shared as T | null, isShared: shared !== null };
}
