import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, renderHook, screen, cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import type { ReactNode } from "react";

/**
 * Fausse base volontairement « perméable » : elle renvoie toutes les lignes,
 * y compris celles d'autres comptes, pour vérifier que l'application les écarte.
 * Seuls les filtres eq / in sont appliqués.
 */
const db = vi.hoisted(() => ({
  rows: {} as Record<string, any[]>,
  shared: [] as any[],
  rpcFails: false,
  leak: true,
  read: [] as string[],
  inserts: [] as { table: string; row: any }[],
  spaces: new Set<string>(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const filters: ((r: any) => boolean)[] = [];
    let single = false;
    const run = () => {
      db.read.push(table);
      let data = db.rows[table] ?? [];
      // Les profils et les fiches lisent par filtre explicite ; le reste « fuit » si demandé.
      if (!db.leak || table === "family_medical_profiles") data = data.filter((r) => filters.every((f) => f(r)));
      return { data: single ? data[0] ?? null : data, count: data.length, error: null };
    };
    const builder: any = new Proxy({}, {
      get(_t, prop) {
        if (prop === "then") return (ok: any, ko: any) => Promise.resolve(run()).then(ok, ko);
        if (prop === "eq") return (column: string, value: unknown) => { filters.push((r) => r[column] === value); return builder; };
        if (prop === "in") return (column: string, values: unknown[]) => { filters.push((r) => values.includes(r[column])); return builder; };
        if (prop === "insert") return (row: any) => { db.inserts.push({ table, row }); return builder; };
        if (prop === "maybeSingle") return () => { single = true; return builder; };
        return () => builder;
      },
    });
    return builder;
  };
  return {
    supabase: {
      from,
      rpc: () => Promise.resolve(db.rpcFails ? { data: null, error: { message: "refus" } } : { data: db.shared, error: null }),
      auth: { getUser: () => Promise.resolve({ data: { user: { id: "moi" } }, error: null }) },
    },
  };
});
vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "moi" };
  return { useAuth: () => ({ user }) };
});
vi.mock("@/hooks/useCopilotProfile", () => {
  const profile = { caregiverRole: null, challenges: [], organizationGoals: [], personalGoals: [], preferences: { availableMinutes: null, guidance: "essentiel" } };
  return { useCopilotProfile: () => ({ profile }) };
});
vi.mock("@/lib/spaces", () => ({
  isSpaceActive: (id: string) => db.spaces.has(id),
  loadSpaces: () => Promise.resolve([...db.spaces]),
}));
vi.mock("@/components/hub/HubShell", () => ({ default: ({ title, children }: any) => <div><h1>{title}</h1>{children}</div> }));
vi.mock("@/components/SectionBlock", () => ({ default: ({ children }: any) => <section>{children}</section> }));
vi.mock("@/components/famille/EnfantJour", () => ({ default: () => null }));
vi.mock("@/components/child/ChildCommSettings", () => ({ default: () => null }));
vi.mock("@/components/child/ChildSituations", () => ({ default: () => null }));
vi.mock("@/components/child/ChildEvolution", () => ({ default: () => null }));

import { fetchFamilyData, searchFamily, upcomingItems } from "@/lib/familyOverview";
import FicheMembre from "@/pages/famille/FicheMembre";
import SanteRendezVous from "@/pages/SanteRendezVous";
import { useNextAction } from "@/hooks/useNextAction";

const today = format(new Date(), "yyyy-MM-dd");
const inDays = (n: number) => format(addDays(new Date(), n), "yyyy-MM-dd");
const soon = () => new Date(Date.now() + 60_000).toISOString();
const profile = (id: string, user_id: string, first_name: string, extra: object = {}) => ({ id, user_id, first_name, relation: "Enfant", ...extra });
const appt = (id: string, user_id: string, profile_id: string | null, title: string) => ({ id, user_id, profile_id, title, appointment_at: soon(), location: "", notes: "" });

const wrap = (children: ReactNode, path = "/") => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => {
  db.rpcFails = false;
  db.leak = true;
  db.read = [];
  db.inserts = [];
  db.spaces = new Set(["famille", "sante"]);
  // Partagé avec moi : Nino, sans accès à la santé (la RPC n'envoie alors pas ces champs).
  db.shared = [{ id: "nino", user_id: "voisine", first_name: "Nino", relation: "Enfant" }];
  db.rows = {
    family_medical_profiles: [
      profile("lea", "moi", "Léa", { allergies: "Arachides", current_treatments: "" }),
      profile("tom", "moi", "Tom", { allergies: "", current_treatments: "" }),
      profile("zoe", "inconnu", "Zoé", { allergies: "Pénicilline" }),
    ],
    appointments: [
      appt("1", "moi", "lea", "Dentiste Léa"),
      appt("2", "voisine", "nino", "Orthophonie Nino"),
      appt("3", "inconnu", "zoe", "Secret Zoé"),
      appt("4", "voisine", null, "Perso voisine"),
      appt("5", "voisine", "autre-enfant", "Autre enfant non partagé"),
      appt("6", "inconnu", "nino", "Propriétaire incohérent"),
    ],
    family_vaccinations: [{ id: "v1", user_id: "moi", profile_id: "lea", vaccine_name: "ROR", next_due_date: inDays(-3) }],
    family_medical_documents: [
      { id: "d1", user_id: "moi", profile_id: "lea", file_name: "Ordonnance lunettes", expiry_date: inDays(10) },
      { id: "d2", user_id: "inconnu", profile_id: "zoe", file_name: "Ordonnance secrète", expiry_date: inDays(10) },
    ],
    medications: [{ id: "t1", user_id: "moi", profile_id: "lea", name: "Sirop", schedule_times: [], active: true }],
  };
});
afterEach(cleanup);

describe("Isolation des comptes et des profils", () => {
  it("ne garde que mes lignes et celles d'un membre réellement partagé", async () => {
    const data = await fetchFamilyData("moi");
    expect(data.members.map((m) => [m.name, m.shared])).toEqual([["Léa", false], ["Tom", false], ["Nino", true]]);
    expect(data.appointments.map((a) => a.title)).toEqual(["Dentiste Léa", "Orthophonie Nino"]);
    const everything = JSON.stringify([upcomingItems(data), searchFamily(data, "secr"), searchFamily(data, "Zoé"), searchFamily(data, "perso")]);
    expect(everything).not.toMatch(/secr|Zoé|Perso voisine/i);
  });

  it("revient à mes seules données si la liste des partages échoue", async () => {
    db.rpcFails = true;
    const data = await fetchFamilyData("moi");
    expect(data.sharedUnavailable).toBe(true);
    expect(data.appointments.map((a) => a.title)).toEqual(["Dentiste Léa"]);
  });

  it("met le retard en tête, rattache chaque échéance à son membre et filtre par membre", async () => {
    const data = await fetchFamilyData("moi");
    expect(upcomingItems(data)[0]).toMatchObject({ title: "Rappel ROR", late: true, who: "Léa" });
    expect(upcomingItems(data, new Date(), "nino").map((i) => [i.title, i.shared, i.to])).toEqual([
      ["Orthophonie Nino", true, "/famille/nino?onglet=sante"],
    ]);
    expect(searchFamily(data, "arachide")).toMatchObject([{ group: "Membres", label: "Léa", to: "/famille/lea?onglet=sante" }]);
    expect(searchFamily(data, "lunettes")[0]).toMatchObject({ group: "Documents", who: "Léa" });
  });
});

describe("Fiche d'un membre", () => {
  const fiche = (path: string) => {
    db.leak = false;
    return render(wrap(<Routes><Route path="/famille/:profileId" element={<FicheMembre />} /></Routes>, path));
  };

  it("ne présente jamais une santé non partagée comme « rien à signaler »", async () => {
    db.rows.family_medical_profiles = [];
    fiche("/famille/nino?onglet=sante");
    const urgent = await screen.findByRole("region", { name: "En cas d'urgence" });
    expect(urgent).toHaveTextContent("La santé de Nino n'est pas partagée avec toi");
    expect(screen.queryByText("Aucune information d'urgence renseignée.")).not.toBeInTheDocument();
    expect(screen.queryByText(/Ajouter un rendez-vous|Ajouter un traitement/)).not.toBeInTheDocument();
  });

  it("change de membre sur le même onglet sans garder les informations du précédent", async () => {
    fiche("/famille/lea?onglet=sante");
    expect(await screen.findByText("Arachides")).toBeInTheDocument();
    expect(await screen.findByText("Sirop")).toBeInTheDocument();
    const nav = await screen.findByRole("navigation", { name: "Changer de membre" });
    fireEvent.click(within(nav).getByRole("link", { name: "Tom" }));
    expect(await screen.findByText("Aucun traitement suivi rattaché à Tom.")).toBeInTheDocument();
    expect(screen.queryByText("Arachides")).not.toBeInTheDocument();
    expect(screen.queryByText("Sirop")).not.toBeInTheDocument();
  });

  it("refuse la fiche d'un autre compte non partagée", async () => {
    fiche("/famille/zoe");
    expect(await screen.findByText("Cette fiche n'est pas accessible avec ton compte.")).toBeInTheDocument();
    expect(screen.queryByText("Pénicilline")).not.toBeInTheDocument();
  });
});

describe("Rendez-vous : le membre se choisit une seule fois", () => {
  const save = async (path: string) => {
    db.leak = false;
    const view = render(wrap(<SanteRendezVous />, path));
    await screen.findByText("Dentiste Léa");
    if (!screen.queryByPlaceholderText("Ex : Médecin généraliste")) fireEvent.click(screen.getByText("Nouveau rendez-vous"));
    fireEvent.change(screen.getByPlaceholderText("Ex : Médecin généraliste"), { target: { value: "Pédiatre" } });
    fireEvent.change(view.container.querySelector('input[type="date"]')!, { target: { value: today } });
    fireEvent.change(view.container.querySelector('input[type="time"]')!, { target: { value: "10:00" } });
    fireEvent.click(screen.getByText("Enregistrer"));
    await waitFor(() => expect(db.inserts).toHaveLength(1));
    return db.inserts[0];
  };

  it("enregistre le membre choisi depuis sa fiche, dans le calendrier existant", async () => {
    const insert = await save("/sante/rendez-vous?pour=lea");
    expect(insert).toMatchObject({ table: "appointments", row: { user_id: "moi", profile_id: "lea", title: "Pédiatre" } });
  });

  it("ignore un membre qui n'est pas de mon compte", async () => {
    const insert = await save("/sante/rendez-vous?pour=zoe");
    expect(insert.row.profile_id).toBeNull();
  });
});

describe("Copilote familial", () => {
  const actions = async () => {
    const { result } = renderHook(() => useNextAction(null), { wrapper: ({ children }) => wrap(children) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    return [result.current.next, ...result.current.others];
  };

  it("suggère les éléments autorisés, au nom du membre, sans rien d'un autre compte", async () => {
    db.rows.family_vaccinations = [];
    db.rows.family_medical_documents = [];
    const list = await actions();
    expect(list.map((a) => [a?.label, a?.who])).toEqual([["Dentiste Léa", "Léa"], ["Orthophonie Nino", "Nino"]]);
    expect(list[1]).toMatchObject({ reason: "Partagé avec toi", to: "/famille/nino?onglet=sante", completable: false });
  });

  it("ne suggère rien de familial quand Famille est masquée", async () => {
    db.spaces = new Set(["moi"]);
    const list = await actions();
    expect(list.map((a) => a?.label)).toEqual(["Dentiste Léa"]);
    expect(db.read).not.toContain("family_vaccinations");
    expect(db.read).not.toContain("family_medical_documents");
  });
});
