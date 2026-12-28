import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { celebrate } from "@/lib/gentleBadges";
import {
  Users, Plus, Syringe, FileText, Heart, AlertTriangle, Pill, Stethoscope,
  Trash2, Pencil, ChevronRight, Phone, PlusCircle, ExternalLink, HeartPulse, Search,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { openPrivateFileInNewTab } from "@/lib/privateFiles";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { format, differenceInDays, differenceInYears } from "date-fns";
import { fr } from "date-fns/locale";
import { listSharedFamilyProfiles } from "@/lib/familyProfiles";
import { useFamilyData } from "@/hooks/useFamilyData";
import { searchFamily, upcomingItems } from "@/lib/familyOverview";
import { SearchResults, UpcomingList } from "@/components/famille/FamilyCards";

interface Profile {
  id: string;
  first_name: string;
  relation: string;
  birth_date: string | null;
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
}

interface Vaccination {
  id: string;
  profile_id: string;
  vaccine_name: string;
  date_given: string | null;
  next_due_date: string | null;
  notes: string | null;
}

interface Document {
  id: string;
  profile_id: string;
  file_name: string;
  category: string | null;
  storage_path: string;
  created_at: string;
}

const RELATIONS = ["Enfant", "Conjoint·e", "Moi", "Parent", "Frère/Sœur", "Autre"];
const BLOOD_TYPES = ["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const COMMON_VACCINES = [
  "DTP (Diphtérie-Tétanos-Polio)",
  "ROR (Rougeole-Oreillons-Rubéole)",
  "Coqueluche",
  "Hépatite B",
  "Méningocoque C",
  "Pneumocoque",
  "HPV (Papillomavirus)",
  "Grippe",
  "COVID-19",
  "BCG (Tuberculose)",
  "Rage",
  "Fièvre jaune",
];

export default function Famille() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [vaccinations, setVaccinations] = useState<Vaccination[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [openProfile, setOpenProfile] = useState<Profile | null>(null);
  const [newProfileOpen, setNewProfileOpen] = useState(false);
  const [detailFor, setDetailFor] = useState<Profile | null>(null);
  const [sharedProfiles, setSharedProfiles] = useState<Profile[]>([]);

  const overview = useFamilyData();
  const upcoming = useMemo(() => (overview.data ? upcomingItems(overview.data) : []), [overview.data]);

  /** Après un changement : la liste et la vue d'ensemble sont relues. */
  const reloadAll = () => {
    load();
    overview.refetch();
  };

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: p }, { data: v }, { data: d }, shared] = await Promise.all([
      supabase.from("family_medical_profiles").select("*").eq("user_id", user.id).order("created_at", { ascending: true }),
      supabase.from("family_vaccinations").select("*").eq("user_id", user.id).order("date_given", { ascending: false }),
      supabase.from("family_medical_documents").select("id,profile_id,file_name,category,storage_path,created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
      // Profils partagés : champs filtrés par les permissions du foyer.
      listSharedFamilyProfiles().catch(() => []),
    ]);
    setProfiles((p as Profile[]) || []);
    setVaccinations((v as Vaccination[]) || []);
    setDocuments((d as Document[]) || []);
    setSharedProfiles(shared);

    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [user?.id]);

  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const searching = query.trim().length >= 2;
  const results = useMemo(
    () => (overview.data && searching ? searchFamily(overview.data, query) : []),
    [overview.data, query, searching],
  );
  const setQuery = (value: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set("q", value);
      else next.delete("q");
      return next;
    }, { replace: true });

  // Depuis le « + » : « Ajouter un membre » ouvre directement le formulaire.
  useEffect(() => {
    if (params.get("nouveau") === "1") {
      setNewProfileOpen(true);
      params.delete("nouveau");
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const removeProfile = async (id: string) => {
    if (!confirm("Supprimer ce profil et toutes ses données associées ?")) return;
    const { error } = await supabase.from("family_medical_profiles").delete().eq("id", id);
    if (error) {
      toast.error("Suppression impossible. Le profil et ses données sont conservés.");
      return;
    }
    setProfiles((p) => p.filter((x) => x.id !== id));
    overview.refetch();
    toast.success("Profil supprimé");
  };

  return (
    <div className="nanah-space min-h-screen bg-background">
      <div className="mx-auto w-full max-w-lg px-5 pb-10 pt-5">
        <motion.header initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
          <h1 className="font-serif text-3xl text-foreground">Ma famille</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Tous les profils de ton foyer. Touche un prénom pour ouvrir sa fiche.
          </p>
        </motion.header>

        <div className="relative mb-5">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Document, traitement, contact…"
            aria-label="Rechercher dans ma famille"
            className="h-11 rounded-full bg-card pl-11"
          />
        </div>

        {overview.isError && (
          <div role="alert" className="mb-4 rounded-[20px] border border-border bg-card px-5 py-4 text-sm text-foreground">
            Impossible de charger les échéances et la recherche.
            <button type="button" onClick={() => overview.refetch()} className="ml-2 font-semibold underline">Réessayer</button>
          </div>
        )}
        {overview.data?.sharedUnavailable && (
          <p role="status" className="mb-4 text-xs text-muted-foreground">Les fiches partagées avec toi n'ont pas pu être chargées.</p>
        )}

        {searching ? (
          overview.data ? <SearchResults results={results} /> : !overview.isError && <p className="text-sm text-muted-foreground">Recherche…</p>
        ) : (
        <>
        {/* L'urgence à part du reste */}
        <section aria-label="Urgence" className="mb-4 rounded-[20px] border-2 border-destructive/30 bg-card px-5 py-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <AlertTriangle className="h-4 w-4 text-destructive" /> Urgence
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              ["Ma fiche d'urgence", "/sante/fiche-medicale"],
              ["Numéros utiles", "/sante/ressources"],
            ].map(([label, to]) => (
              <Link key={to} to={to} className="inline-flex min-h-10 items-center rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground">
                {label}
              </Link>
            ))}
            <a href="tel:112" className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground">
              <Phone className="h-3.5 w-3.5" /> 112
            </a>
          </div>
        </section>

        {upcoming.length > 0 && (
          <section className="mb-4">
            <h2 className="pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Prochaines échéances</h2>
            <UpcomingList items={upcoming} />
          </section>
        )}

        {/* Santé de la famille : un seul centre, rattaché à chaque membre */}
        <section className="rounded-[20px] border border-border/70 bg-card px-5 py-4">
          <Link to="/sante" className="group flex items-center gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary/60 text-foreground">
              <HeartPulse className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">Santé de la famille</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                Rendez-vous, traitements, fiche d'urgence, ressources.
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
          </Link>
          <div className="mt-3 flex flex-wrap gap-2 pl-[60px]">
            {[
              ["Rendez-vous", "/sante/rendez-vous"],
              ["Traitements", "/sante/medicaments"],
              ["Agenda familial", "/organisation"],
            ].map(([label, to]) => (
              <Link
                key={to}
                to={to}
                className="rounded-full border border-border/70 bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40"
              >
                {label}
              </Link>
            ))}
          </div>
        </section>

        <p className="pb-2 pt-7 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Les membres{profiles.length > 0 ? ` · ${profiles.length}` : ""}
        </p>

        {loading ? (
          <p className="text-sm text-muted-foreground">Chargement…</p>
        ) : profiles.length === 0 ? (
          <div className="rounded-[20px] border border-dashed border-border bg-card/50 px-5 py-10 text-center">
            <Users className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" strokeWidth={1.5} />
            <p className="text-sm text-foreground">Ta famille n'est pas encore arrivée ici.</p>
            <p className="mt-1 text-xs text-muted-foreground">Ajoute les membres de ton foyer pour tout retrouver au même endroit.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {profiles.map((p) => {
              const age = p.birth_date ? differenceInYears(new Date(), new Date(p.birth_date)) : null;
              const nbVaccines = vaccinations.filter((v) => v.profile_id === p.id).length;
              const nbDocs = documents.filter((d) => d.profile_id === p.id).length;
              const facts = [
                p.allergies.trim() ? "Allergies" : null,
                p.current_treatments.trim() ? "Traitement" : null,
                `${nbVaccines} vaccin${nbVaccines > 1 ? "s" : ""}`,
                `${nbDocs} document${nbDocs > 1 ? "s" : ""}`,
              ].filter(Boolean);
              return (
                <li key={p.id} className="flex items-center gap-2 rounded-[20px] border border-border/70 bg-card pr-2 transition-colors hover:border-primary/40">
                  <Link to={`/famille/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3.5 py-3.5 pl-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary/70 text-base font-semibold text-foreground">
                      {p.first_name.charAt(0).toUpperCase() || "?"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">{p.first_name || "Sans nom"}</span>
                        {p.blood_type && (
                          <span className="shrink-0 rounded-full bg-secondary/60 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            {p.blood_type}
                          </span>
                        )}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {p.relation || "Membre"}{age !== null ? ` · ${age} an${age > 1 ? "s" : ""}` : ""}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground/80">{facts.join(" · ")}</span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDetailFor(p)}
                    aria-label={`Résumé santé de ${p.first_name}`}
                    title="Résumé santé, vaccins, modifier"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
                  >
                    <Stethoscope className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                </li>
              );
            })}
          </ul>
        )}

        <button
          type="button"
          onClick={() => setNewProfileOpen(true)}
          className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[20px] border border-dashed border-border bg-card/50 px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40"
        >
          <Plus className="h-4 w-4 text-primary" /> Ajouter un membre
        </button>

        {/* Profils partagés avec moi — consultation seule */}
        {sharedProfiles.length > 0 && (
          <section className="mt-8">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Partagés avec moi</h2>
            <p className="mt-1 mb-3 text-sm text-muted-foreground">
              Ces fiches vous sont partagées par un proche. Vous pouvez les consulter, pas les modifier.
            </p>
            <div className="grid grid-cols-1 gap-2">
              {sharedProfiles.map((p) => {
                const age = p.birth_date ? differenceInYears(new Date(), new Date(p.birth_date)) : null;
                return (
                  <Card key={p.id} className="border-dashed transition-colors hover:border-primary/40">
                    <Link to={`/famille/${p.id}`} className="block">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center text-lg font-semibold text-muted-foreground shrink-0">
                          {p.first_name.charAt(0).toUpperCase() || "?"}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold truncate">{p.first_name || "Sans nom"}</p>
                            <span className="text-[10px] font-semibold rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                              Lecture seule
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {p.relation || "Membre"}{age !== null ? ` · ${age} an${age > 1 ? "s" : ""}` : ""}
                          </p>
                          {p.allergies.trim() && (
                            <p className="mt-2 text-xs text-muted-foreground">
                              <span className="font-medium text-foreground">Allergies : </span>
                              {p.allergies}
                            </p>
                          )}
                          {p.current_treatments.trim() && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              <span className="font-medium text-foreground">Traitements : </span>
                              {p.current_treatments}
                            </p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                    </Link>
                  </Card>
                );
              })}
            </div>
          </section>
        )}
        </>
        )}
      </div>


      {/* Nouveau profil */}
      <ProfileDialog
        open={newProfileOpen || openProfile !== null}
        profile={openProfile}
        onClose={() => { setNewProfileOpen(false); setOpenProfile(null); }}
        userId={user?.id}
        onSaved={reloadAll}
      />

      {/* Détail profil */}
      <ProfileDetail
        profile={detailFor}
        onClose={() => setDetailFor(null)}
        onEdit={(p) => { setDetailFor(null); setOpenProfile(p); }}
        onDelete={async (p) => { await removeProfile(p.id); setDetailFor(null); }}
        vaccinations={vaccinations.filter((v) => v.profile_id === detailFor?.id)}
        documents={documents.filter((d) => d.profile_id === detailFor?.id)}
        onVaccineChanged={reloadAll}
        userId={user?.id}
      />
    </div>
  );
}

function ProfileDialog({
  open, profile, onClose, userId, onSaved,
}: {
  open: boolean;
  profile: Profile | null;
  onClose: () => void;
  userId?: string;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<Partial<Profile>>({});

  useEffect(() => {
    if (!open) return;
    setForm(profile || { first_name: "", relation: "Enfant", blood_type: "", allergies: "", diagnoses: "", current_treatments: "", medical_history: "", doctor_name: "", doctor_phone: "", emergency_contact_name: "", emergency_contact_phone: "", notes: "" });
  }, [open, profile]);

  const set = (k: keyof Profile, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!userId) return;
    if (!form.first_name?.trim()) return toast.error("Prénom requis");
    const payload = {
      first_name: form.first_name ?? "",
      relation: form.relation ?? "",
      birth_date: form.birth_date || null,
      blood_type: form.blood_type ?? "",
      allergies: form.allergies ?? "",
      diagnoses: form.diagnoses ?? "",
      current_treatments: form.current_treatments ?? "",
      medical_history: form.medical_history ?? "",
      doctor_name: form.doctor_name ?? "",
      doctor_phone: form.doctor_phone ?? "",
      emergency_contact_name: form.emergency_contact_name ?? "",
      emergency_contact_phone: form.emergency_contact_phone ?? "",
      notes: form.notes ?? "",
    };
    if (profile) {
      const { error } = await supabase.from("family_medical_profiles").update(payload).eq("id", profile.id);
      if (error) return toast.error(error.message);
    } else {
      const { error } = await supabase.from("family_medical_profiles").insert({ user_id: userId, ...payload });
      if (error) return toast.error(error.message);
      celebrate("first_child");
    }
    toast.success("Enregistré");
    onSaved();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{profile ? "Modifier le profil" : "Nouveau profil"}</DialogTitle></DialogHeader>
        <Tabs defaultValue="identity" className="w-full">
          <TabsList className="grid grid-cols-4 w-full">
            <TabsTrigger value="identity">Identité</TabsTrigger>
            <TabsTrigger value="medical">Médical</TabsTrigger>
            <TabsTrigger value="contacts">Contacts</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
          </TabsList>

          <TabsContent value="identity" className="space-y-3 pt-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Prénom *</Label>
                <Input value={form.first_name || ""} onChange={(e) => set("first_name", e.target.value)} />
              </div>
              <div>
                <Label>Relation</Label>
                <Select value={form.relation || ""} onValueChange={(v) => set("relation", v)}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>{RELATIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Date de naissance</Label>
                <Input type="date" value={form.birth_date || ""} onChange={(e) => set("birth_date", e.target.value)} />
              </div>
              <div>
                <Label>Groupe sanguin</Label>
                <Select value={form.blood_type || ""} onValueChange={(v) => set("blood_type", v)}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>{BLOOD_TYPES.filter(Boolean).map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="medical" className="space-y-3 pt-3">
            <div>
              <Label>Allergies</Label>
              <Textarea value={form.allergies || ""} onChange={(e) => set("allergies", e.target.value)} rows={2} placeholder="Ex : Arachides, pénicilline…" />
            </div>
            <div>
              <Label>Diagnostics / pathologies</Label>
              <Textarea value={form.diagnoses || ""} onChange={(e) => set("diagnoses", e.target.value)} rows={2} placeholder="Ex : Asthme, diabète…" />
            </div>
            <div>
              <Label>Traitements en cours</Label>
              <Textarea value={form.current_treatments || ""} onChange={(e) => set("current_treatments", e.target.value)} rows={2} />
            </div>
            <div>
              <Label>Antécédents médicaux</Label>
              <Textarea value={form.medical_history || ""} onChange={(e) => set("medical_history", e.target.value)} rows={2} />
            </div>
          </TabsContent>

          <TabsContent value="contacts" className="space-y-3 pt-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Médecin traitant</Label>
                <Input value={form.doctor_name || ""} onChange={(e) => set("doctor_name", e.target.value)} />
              </div>
              <div>
                <Label>Téléphone médecin</Label>
                <Input type="tel" value={form.doctor_phone || ""} onChange={(e) => set("doctor_phone", e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Contact d'urgence</Label>
                <Input value={form.emergency_contact_name || ""} onChange={(e) => set("emergency_contact_name", e.target.value)} />
              </div>
              <div>
                <Label>Téléphone urgence</Label>
                <Input type="tel" value={form.emergency_contact_phone || ""} onChange={(e) => set("emergency_contact_phone", e.target.value)} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="notes" className="pt-3">
            <Label>Notes libres</Label>
            <Textarea value={form.notes || ""} onChange={(e) => set("notes", e.target.value)} rows={6} placeholder="Toute info utile à retenir…" />
          </TabsContent>
        </Tabs>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button onClick={save}>Enregistrer</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProfileDetail({
  profile, onClose, onEdit, onDelete, vaccinations, documents, onVaccineChanged, userId,
}: {
  profile: Profile | null;
  onClose: () => void;
  onEdit: (p: Profile) => void;
  onDelete: (p: Profile) => void;
  vaccinations: Vaccination[];
  documents: Document[];
  onVaccineChanged: () => void;
  userId?: string;
}) {
  const [addVacOpen, setAddVacOpen] = useState(false);

  const openDoc = async (d: Document) => {
    const ok = await openPrivateFileInNewTab("family-medical-docs", d.storage_path, d.file_name);
    if (!ok) toast.error("Impossible d'ouvrir");
  };

  const removeVaccine = async (id: string) => {
    if (!confirm("Supprimer ce vaccin ?")) return;
    await supabase.from("family_vaccinations").delete().eq("id", id);
    onVaccineChanged();
  };

  if (!profile) return null;
  const age = profile.birth_date ? differenceInYears(new Date(), new Date(profile.birth_date)) : null;

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center font-semibold text-primary">
              {profile.first_name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p>{profile.first_name}</p>
              <p className="text-xs font-normal text-muted-foreground">
                {profile.relation}{age !== null ? ` · ${age} ans` : ""}{profile.blood_type ? ` · ${profile.blood_type}` : ""}
              </p>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Médical résumé */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <SummaryBlock icon={AlertTriangle} tone="rose" title="Allergies" content={profile.allergies || "—"} />
            <SummaryBlock icon={Pill} tone="sky" title="Traitements" content={profile.current_treatments || "—"} />
            <SummaryBlock icon={Stethoscope} tone="sage" title="Diagnostics" content={profile.diagnoses || "—"} />
            <SummaryBlock icon={Heart} tone="sand" title="Antécédents" content={profile.medical_history || "—"} />
          </div>

          {/* Contacts */}
          {(profile.doctor_name || profile.doctor_phone || profile.emergency_contact_name) && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Contacts</CardTitle></CardHeader>
              <CardContent className="text-sm space-y-1.5">
                {profile.doctor_name && (
                  <div className="flex items-center gap-2">
                    <Stethoscope className="h-4 w-4 text-muted-foreground" />
                    <span>{profile.doctor_name}</span>
                    {profile.doctor_phone && (
                      <a href={`tel:${profile.doctor_phone}`} className="ml-auto text-primary hover:underline text-xs flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {profile.doctor_phone}
                      </a>
                    )}
                  </div>
                )}
                {profile.emergency_contact_name && (
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                    <span>{profile.emergency_contact_name}</span>
                    {profile.emergency_contact_phone && (
                      <a href={`tel:${profile.emergency_contact_phone}`} className="ml-auto text-primary hover:underline text-xs flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {profile.emergency_contact_phone}
                      </a>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Vaccins */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm flex items-center gap-2"><Syringe className="h-4 w-4" /> Carnet de vaccination</CardTitle>
              <Button size="sm" variant="ghost" onClick={() => setAddVacOpen(true)}>
                <PlusCircle className="h-4 w-4 mr-1" /> Ajouter
              </Button>
            </CardHeader>
            <CardContent className="space-y-1">
              {vaccinations.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun vaccin enregistré.</p>
              ) : (
                vaccinations.map((v) => {
                  const daysLeft = v.next_due_date ? differenceInDays(new Date(v.next_due_date), new Date()) : null;
                  const tone = daysLeft == null ? "text-muted-foreground"
                    : daysLeft < 0 ? "text-rose-600"
                    : daysLeft <= 60 ? "text-amber-600"
                    : "text-muted-foreground";
                  return (
                    <div key={v.id} className="flex items-center justify-between py-1.5 border-b last:border-0 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{v.vaccine_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {v.date_given ? `Fait le ${format(new Date(v.date_given), "d MMM yyyy", { locale: fr })}` : "Date inconnue"}
                          {v.next_due_date && (
                            <> · <span className={tone}>
                              Rappel {format(new Date(v.next_due_date), "d MMM yyyy", { locale: fr })}
                              {daysLeft != null && (daysLeft < 0 ? ` (à prévoir depuis ${Math.abs(daysLeft)}j)` : ` (dans ${daysLeft}j)`)}
                            </span></>
                          )}
                        </p>
                      </div>
                      <Button size="icon" variant="ghost" onClick={() => removeVaccine(v.id)}>
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Documents */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm flex items-center gap-2"><FileText className="h-4 w-4" /> Documents</CardTitle>
              <Button size="sm" variant="ghost" asChild>
                <Link to={`/famille/${profile.id}/documents`}>
                  <ExternalLink className="h-3.5 w-3.5 mr-1" /> Gérer
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-1">
              {documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun document.</p>
              ) : (
                documents.slice(0, 5).map((d) => (
                  <button key={d.id} onClick={() => openDoc(d)} className="flex items-center gap-2 w-full py-1.5 border-b last:border-0 text-sm text-left hover:text-primary">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span className="flex-1 truncate">{d.file_name}</span>
                    <span className="text-xs text-muted-foreground">{format(new Date(d.created_at), "d MMM", { locale: fr })}</span>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          {/* Notes */}
          {profile.notes && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Notes</CardTitle></CardHeader>
              <CardContent><p className="whitespace-pre-wrap text-sm">{profile.notes}</p></CardContent>
            </Card>
          )}
        </div>

        <DialogFooter className="flex-row justify-between sm:justify-between">
          <Button variant="ghost" onClick={() => onDelete(profile)} className="text-rose-600">
            <Trash2 className="h-4 w-4 mr-1" /> Supprimer
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>Fermer</Button>
            <Button onClick={() => onEdit(profile)}><Pencil className="h-4 w-4 mr-1" /> Modifier</Button>
          </div>
        </DialogFooter>

        <VaccineDialog
          open={addVacOpen}
          onClose={() => setAddVacOpen(false)}
          userId={userId}
          profileId={profile.id}
          onSaved={onVaccineChanged}
        />
      </DialogContent>
    </Dialog>
  );
}

function SummaryBlock({ icon: Icon, tone, title, content }: { icon: any; tone: "rose" | "sage" | "sky" | "sand"; title: string; content: string }) {
  const cls: Record<string, string> = {
    rose: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
    sage: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    sky: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    sand: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  };
  return (
    <div className="rounded-xl border border-border/60 bg-card p-3">
      <div className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium mb-1.5 ${cls[tone]}`}>
        <Icon className="h-3 w-3" /> {title}
      </div>
      <p className="text-sm text-foreground whitespace-pre-wrap line-clamp-3">{content}</p>
    </div>
  );
}

function VaccineDialog({
  open, onClose, userId, profileId, onSaved,
}: {
  open: boolean;
  onClose: () => void;
  userId?: string;
  profileId: string;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [customName, setCustomName] = useState("");
  const [dateGiven, setDateGiven] = useState("");
  const [nextDue, setNextDue] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (open) {
      setName(COMMON_VACCINES[0]);
      setCustomName("");
      setDateGiven(format(new Date(), "yyyy-MM-dd"));
      setNextDue("");
      setNotes("");
    }
  }, [open]);

  const save = async () => {
    if (!userId) return;
    const vaccineName = name === "__other__" ? customName.trim() : name;
    if (!vaccineName) return toast.error("Nom du vaccin requis");
    const { error } = await supabase.from("family_vaccinations").insert({
      user_id: userId,
      profile_id: profileId,
      vaccine_name: vaccineName,
      date_given: dateGiven || null,
      next_due_date: nextDue || null,
      notes: notes || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Vaccin ajouté");
    onSaved();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Ajouter un vaccin</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Vaccin</Label>
            <Select value={name} onValueChange={setName}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {COMMON_VACCINES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                <SelectItem value="__other__">Autre…</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {name === "__other__" && (
            <div>
              <Label>Nom du vaccin</Label>
              <Input value={customName} onChange={(e) => setCustomName(e.target.value)} />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Date d'administration</Label>
              <Input type="date" value={dateGiven} onChange={(e) => setDateGiven(e.target.value)} />
            </div>
            <div>
              <Label>Prochain rappel</Label>
              <Input type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Ex : lot, effet secondaire…" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button onClick={save}>Ajouter</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
