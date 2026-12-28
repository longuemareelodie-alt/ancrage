/**
 * Vue d'ensemble « Famille » : une seule lecture des données déjà enregistrées,
 * pour les échéances, la recherche et les fiches. Rien n'est copié ni stocké.
 *
 * Isolation : le serveur (règles d'accès) reste l'autorité, par membre et par
 * catégorie. Ici on ajoute un second filtre : une ligne d'un autre compte n'est
 * gardée que si elle est rattachée à un membre réellement partagé avec moi.
 */
import { addDays, format, parseISO } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { listSharedFamilyProfiles, type SharedFamilyProfile } from "@/lib/familyProfiles";

const PAGE = 1000;

export type FamilyMember = {
  id: string;
  ownerId: string;
  name: string;
  relation: string;
  shared: boolean;
  /** Faux : la santé de cette fiche partagée ne m'est pas ouverte (à ne pas lire comme « rien »). */
  healthShared: boolean;
  bloodType: string;
  allergies: string;
  treatments: string;
  diagnoses: string;
  history: string;
  notes: string;
  doctorName: string;
  doctorPhone: string;
  emergencyName: string;
  emergencyPhone: string;
};

type Owned = { user_id: string; profile_id: string | null };
export type AppointmentRow = Owned & { id: string; title: string; appointment_at: string; location: string | null; notes: string | null };
export type EventRow = Owned & { id: string; title: string; event_date: string; event_time: string | null; location: string | null; category: string | null; description: string | null };
export type VaccineRow = Owned & { id: string; vaccine_name: string; next_due_date: string | null; date_given: string | null; notes: string | null };
export type MedicationRow = Owned & { id: string; name: string; dosage: string | null; frequency: string | null; schedule_times: string[] | null; notes: string | null };
export type MedicalEventRow = Owned & { id: string; title: string; event_date: string; event_type: string; practitioner: string | null; description: string | null };
export type DocumentRow = Owned & { id: string; file_name: string; doc_type: string | null; category: string | null; doctor_name: string | null; notes: string | null; expiry_date: string | null };
export type ContactRow = Owned & { id: string; name: string; role: string | null; phone: string | null };
export type VaultRow = { id: string; name: string; category: string | null; notes: string | null };

export type FamilyData = {
  uid: string;
  members: FamilyMember[];
  /** La liste des partages n'a pas pu être lue : on n'affiche alors que mes données. */
  sharedUnavailable: boolean;
  appointments: AppointmentRow[];
  events: EventRow[];
  vaccinations: VaccineRow[];
  medications: MedicationRow[];
  medicalEvents: MedicalEventRow[];
  documents: DocumentRow[];
  contacts: ContactRow[];
  vault: VaultRow[];
};

/** Mes lignes, plus celles rattachées à un membre partagé avec moi par son propriétaire. */
export function scopeRows<T extends { user_id?: string | null; profile_id?: string | null }>(
  rows: T[] | null | undefined,
  uid: string,
  shared: readonly { id: string; user_id: string }[],
): T[] {
  return (rows ?? []).filter(
    (r) => r.user_id === uid || (!!r.profile_id && shared.some((p) => p.id === r.profile_id && p.user_id === r.user_id)),
  );
}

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

type OwnProfileRow = Record<string, unknown> & { id: string; user_id: string };

export function toMember(row: object, shared: boolean): FamilyMember {
  const r = row as unknown as Record<string, unknown>;
  const text = (key: string) => (typeof r[key] === "string" ? (r[key] as string).trim() : "");
  return {
    id: String(r.id),
    ownerId: String(r.user_id),
    name: text("first_name") || "Sans nom",
    relation: text("relation"),
    shared,
    healthShared: !shared || r.health_shared === true,
    bloodType: text("blood_type"),
    allergies: text("allergies"),
    treatments: text("current_treatments"),
    diagnoses: text("diagnoses"),
    history: text("medical_history"),
    notes: text("notes"),
    doctorName: text("doctor_name"),
    doctorPhone: text("doctor_phone"),
    emergencyName: text("emergency_contact_name"),
    emergencyPhone: text("emergency_contact_phone"),
  };
}

export async function fetchFamilyData(uid: string, now = new Date()): Promise<FamilyData> {
  let sharedUnavailable = false;
  const [own, sharedList] = await Promise.all([
    allRows<OwnProfileRow>((a, b) => supabase.from("family_medical_profiles").select("*").eq("user_id", uid).order("created_at").order("id").range(a, b)),
    listSharedFamilyProfiles().catch(() => {
      sharedUnavailable = true;
      return [] as SharedFamilyProfile[];
    }),
  ]);
  const shared = sharedList.filter((p) => p.user_id !== uid);
  const owners = [uid, ...new Set(shared.map((p) => p.user_id))];
  const today = format(now, "yyyy-MM-dd");

  const [appointments, events, vaccinations, medications, medicalEvents, documents, contacts, vault] = await Promise.all([
    allRows<AppointmentRow>((a, b) => supabase.from("appointments").select("id, user_id, profile_id, title, appointment_at, location, notes")
      .in("user_id", owners).gte("appointment_at", now.toISOString()).order("appointment_at").order("id").range(a, b)),
    allRows<EventRow>((a, b) => supabase.from("agenda_events").select("id, user_id, profile_id, title, event_date, event_time, location, category, description")
      .in("user_id", owners).gte("event_date", today).order("event_date").order("id").range(a, b)),
    allRows<VaccineRow>((a, b) => supabase.from("family_vaccinations").select("id, user_id, profile_id, vaccine_name, next_due_date, date_given, notes")
      .in("user_id", owners).order("id").range(a, b)),
    allRows<MedicationRow>((a, b) => supabase.from("medications").select("id, user_id, profile_id, name, dosage, frequency, schedule_times, notes")
      .in("user_id", owners).eq("active", true).order("name").order("id").range(a, b)),
    allRows<MedicalEventRow>((a, b) => supabase.from("family_medical_events").select("id, user_id, profile_id, title, event_date, event_type, practitioner, description")
      .in("user_id", owners).order("event_date", { ascending: false }).order("id").range(a, b)),
    allRows<DocumentRow>((a, b) => supabase.from("family_medical_documents").select("id, user_id, profile_id, file_name, doc_type, category, doctor_name, notes, expiry_date")
      .in("user_id", owners).order("created_at", { ascending: false }).order("id").range(a, b)),
    allRows<ContactRow>((a, b) => supabase.from("child_contacts").select("id, user_id, profile_id, name, role, phone")
      .in("user_id", owners).order("name").order("id").range(a, b)),
    allRows<VaultRow>((a, b) => supabase.from("vault_documents").select("id, name, category, notes")
      .eq("user_id", uid).order("name").order("id").range(a, b)),
  ]);

  return {
    uid,
    members: [...own.map((p) => toMember(p, false)), ...shared.map((p) => toMember(p, true))],
    sharedUnavailable,
    appointments: scopeRows(appointments, uid, shared),
    events: scopeRows(events, uid, shared),
    vaccinations: scopeRows(vaccinations, uid, shared),
    medications: scopeRows(medications, uid, shared),
    medicalEvents: scopeRows(medicalEvents, uid, shared),
    documents: scopeRows(documents, uid, shared),
    contacts: scopeRows(contacts, uid, shared),
    vault,
  };
}

export type UpcomingItem = {
  key: string;
  kind: "rdv" | "vaccin" | "document";
  title: string;
  /** yyyy-MM-dd, jour local */
  date: string;
  time: string | null;
  late: boolean;
  profileId: string | null;
  who: string | null;
  shared: boolean;
  to: string;
};

const nameIndex = (data: FamilyData) => new Map(data.members.map((m) => [m.id, m]));
const fiche = (id: string) => `/famille/${id}?onglet=sante`;

/**
 * Prochaines échéances : rendez-vous et agenda (30 jours), rappels de vaccin
 * (60 jours, retards compris), documents qui expirent (30 jours avant ou après).
 * Un même rendez-vous noté à la fois en santé et dans l'agenda n'apparaît qu'une fois.
 */
export function upcomingItems(data: FamilyData, now = new Date(), profileId?: string): UpcomingItem[] {
  const members = nameIndex(data);
  const day = (d: Date) => format(d, "yyyy-MM-dd");
  const today = day(now);
  const in30 = day(addDays(now, 30));
  const in60 = day(addDays(now, 60));
  const ago30 = day(addDays(now, -30));
  const items: UpcomingItem[] = [];
  const seen = new Set<string>();

  const push = (item: Omit<UpcomingItem, "who" | "shared" | "late">, owner: string, late = false) => {
    if (profileId && item.profileId !== profileId) return;
    const member = item.profileId ? members.get(item.profileId) : undefined;
    items.push({ ...item, late, who: member?.name ?? null, shared: owner !== data.uid });
  };
  const rdvKey = (title: string, date: string, time: string | null, owner: string) =>
    `${owner}|${title.trim().toLowerCase()}|${date}|${time ?? ""}`;

  data.appointments.forEach((a) => {
    const at = new Date(a.appointment_at);
    const date = day(at);
    if (at < now || date > in30) return;
    const time = format(at, "HH:mm");
    seen.add(rdvKey(a.title, date, time, a.user_id));
    push({ key: "a" + a.id, kind: "rdv", title: a.title, date, time, profileId: a.profile_id,
      to: a.user_id === data.uid ? "/sante/rendez-vous" : fiche(a.profile_id!) }, a.user_id);
  });

  data.events.forEach((e) => {
    if (e.event_date < today || e.event_date > in30) return;
    if (e.category === "travail" && !e.profile_id) return;
    const time = e.event_time ? e.event_time.slice(0, 5) : null;
    if (seen.has(rdvKey(e.title, e.event_date, time, e.user_id))) return;
    push({ key: "e" + e.id, kind: "rdv", title: e.title, date: e.event_date, time, profileId: e.profile_id,
      to: e.user_id === data.uid ? "/organisation" : fiche(e.profile_id!) }, e.user_id);
  });

  data.vaccinations.forEach((v) => {
    if (!v.next_due_date || v.next_due_date > in60) return;
    push({ key: "v" + v.id, kind: "vaccin", title: `Rappel ${v.vaccine_name}`, date: v.next_due_date, time: null,
      profileId: v.profile_id, to: v.profile_id ? fiche(v.profile_id) : "/famille" }, v.user_id, v.next_due_date < today);
  });

  data.documents.forEach((d) => {
    if (!d.expiry_date || d.expiry_date > in30 || d.expiry_date < ago30) return;
    push({ key: "d" + d.id, kind: "document", title: d.file_name, date: d.expiry_date, time: null, profileId: d.profile_id,
      to: documentLink(d) }, d.user_id, d.expiry_date < today);
  });

  return items.sort((a, b) =>
    Number(b.late) - Number(a.late) || `${a.date}${a.time ?? "99"}`.localeCompare(`${b.date}${b.time ?? "99"}`));
}

function documentLink(d: DocumentRow): string {
  if (!d.profile_id) return "/famille";
  return `/famille/${d.profile_id}/documents?q=${encodeURIComponent(d.file_name)}`;
}

export type SearchResult = {
  key: string;
  group: "Membres" | "Documents" | "Traitements" | "Rendez-vous" | "Contacts" | "Vaccins" | "Carnet";
  label: string;
  detail: string;
  who: string | null;
  shared: boolean;
  to: string;
};

export const fold = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Cherche dans les informations déjà enregistrées et autorisées. Deux lettres minimum. */
export function searchFamily(data: FamilyData, query: string): SearchResult[] {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const members = nameIndex(data);
  const hit = (...values: (string | null | undefined)[]) => values.some((v) => !!v && fold(v).includes(q));
  const out: SearchResult[] = [];
  const push = (r: Omit<SearchResult, "who" | "shared">, profileId: string | null, owner: string) =>
    out.push({ ...r, who: profileId ? members.get(profileId)?.name ?? null : null, shared: owner !== data.uid });
  const day = (d: string) => format(parseISO(d), "dd/MM/yyyy");

  data.members.forEach((m) => {
    const fields: [string, string][] = [
      ["Allergies", m.allergies], ["Traitements", m.treatments], ["Diagnostics", m.diagnoses],
      ["Antécédents", m.history], ["Groupe sanguin", m.bloodType], ["Médecin", `${m.doctorName} ${m.doctorPhone}`.trim()],
      ["Contact d'urgence", `${m.emergencyName} ${m.emergencyPhone}`.trim()], ["Notes", m.notes],
    ];
    const found = fields.find(([label, value]) => !!value && hit(label, value));
    if (!found && !hit(m.name, m.relation)) return;
    push({ key: "m" + m.id, group: "Membres", label: m.name, detail: found ? `${found[0]} : ${found[1]}` : m.relation,
      to: found ? fiche(m.id) : `/famille/${m.id}` }, null, m.ownerId);
  });
  data.documents.forEach((d) => {
    if (!hit(d.file_name, d.doctor_name, d.notes, d.doc_type, d.category)) return;
    push({ key: "d" + d.id, group: "Documents", label: d.file_name, detail: d.doctor_name ?? d.doc_type ?? "", to: documentLink(d) }, d.profile_id, d.user_id);
  });
  data.vault.forEach((d) => {
    if (!hit(d.name, d.notes, d.category)) return;
    push({ key: "c" + d.id, group: "Documents", label: d.name, detail: "Coffre familial", to: "/famille/coffre" }, null, data.uid);
  });
  data.medications.forEach((m) => {
    if (!hit(m.name, m.dosage, m.notes)) return;
    push({ key: "t" + m.id, group: "Traitements", label: m.name, detail: [m.dosage, m.frequency].filter(Boolean).join(" · "),
      to: m.user_id === data.uid ? "/sante/medicaments" : fiche(m.profile_id!) }, m.profile_id, m.user_id);
  });
  data.appointments.forEach((a) => {
    if (!hit(a.title, a.location, a.notes)) return;
    push({ key: "a" + a.id, group: "Rendez-vous", label: a.title, detail: day(a.appointment_at),
      to: a.user_id === data.uid ? "/sante/rendez-vous" : fiche(a.profile_id!) }, a.profile_id, a.user_id);
  });
  data.events.forEach((e) => {
    if (!hit(e.title, e.location, e.description)) return;
    push({ key: "e" + e.id, group: "Rendez-vous", label: e.title, detail: day(e.event_date),
      to: e.user_id === data.uid ? "/organisation" : fiche(e.profile_id!) }, e.profile_id, e.user_id);
  });
  data.contacts.forEach((c) => {
    if (!c.profile_id || !hit(c.name, c.role, c.phone)) return;
    push({ key: "p" + c.id, group: "Contacts", label: c.name, detail: [c.role, c.phone].filter(Boolean).join(" · "),
      to: `/famille/${c.profile_id}?onglet=contacts` }, c.profile_id, c.user_id);
  });
  data.vaccinations.forEach((v) => {
    if (!v.profile_id || !hit(v.vaccine_name, v.notes)) return;
    push({ key: "v" + v.id, group: "Vaccins", label: v.vaccine_name, detail: v.next_due_date ? `Rappel le ${day(v.next_due_date)}` : "",
      to: fiche(v.profile_id) }, v.profile_id, v.user_id);
  });
  data.medicalEvents.forEach((e) => {
    if (!e.profile_id || !hit(e.title, e.practitioner, e.description)) return;
    push({ key: "n" + e.id, group: "Carnet", label: e.title, detail: day(e.event_date), to: `/famille/${e.profile_id}/carnet` }, e.profile_id, e.user_id);
  });
  return out;
}
