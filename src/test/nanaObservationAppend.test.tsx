import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({ from: vi.fn(), getUser: vi.fn(), inserts: [] as { table: string; payload: unknown }[], updates: [] as string[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from, auth: { getUser: mocks.getUser } } }));
vi.mock("@/lib/childPhotos", () => ({ loadChildPhotos: vi.fn().mockResolvedValue({}) }));
vi.mock("@/components/child/PictoChoice", () => ({
  default: ({ onPick }: { onPick: (key: string) => void }) => <button onClick={() => onPick("reponses:je-ne-sais-pas")}>Choisir cette réponse</button>,
  SpeakLine: () => null,
}));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

import Situation from "@/pages/autonomie/Situation";

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.inserts = [];
  mocks.updates = [];
  mocks.getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
  mocks.from.mockImplementation((table: string) => {
    const chain: Record<string, unknown> = {};
    for (const method of ["select", "eq", "order"]) chain[method] = vi.fn().mockReturnValue(chain);
    chain.insert = vi.fn((payload: unknown) => { mocks.inserts.push({ table, payload }); return chain; });
    chain.update = vi.fn(() => { mocks.updates.push(table); return chain; });
    chain.single = vi.fn().mockResolvedValue({ data: { id: `${table}-id` }, error: null });
    chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve({
      data: table === "family_medical_profiles" ? [{ id: "child-test", first_name: "Léa", nickname: null, birth_date: null, communication_modes: [], question_prefs: [], answer_prefs: [], picto_mode: "parfois", picto_show_text: true, max_choices: null }] : [],
      error: null,
    }).then(resolve);
    return chain;
  });
});

async function reachEnd() {
  render(<MemoryRouter initialEntries={["/autonomie/situation?enfant=child-test&modele=colere"]}><Situation /></MemoryRouter>);
  fireEvent.click(await screen.findByRole("button", { name: "Commencer" }));
  for (let index = 0; index < 3; index += 1) {
    fireEvent.click(await screen.findByRole("button", { name: "Choisir cette réponse" }));
  }
  await screen.findByRole("button", { name: "Enregistrer ce que je veux garder en mémoire" });
}

describe("Historique des observations du lot 03", () => {
  it("l'enregistrement direct ajoute sans réécrire", async () => {
    await reachEnd();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer ce que je veux garder en mémoire" }));
    await waitFor(() => expect(mocks.inserts.filter((item) => item.table === "child_situation_observations")).toHaveLength(1));
    expect(mocks.updates).not.toContain("child_situation_observations");
  });

  it("une action liée avant l'enregistrement final produit deux ajouts et aucune réécriture", async () => {
    await reachEnd();
    fireEvent.click(screen.getByRole("button", { name: "Créer une tâche" }));
    await waitFor(() => expect(mocks.inserts.filter((item) => item.table === "child_situation_observations")).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer ce que je veux garder en mémoire" }));
    await waitFor(() => expect(mocks.inserts.filter((item) => item.table === "child_situation_observations")).toHaveLength(2));
    expect(mocks.updates).not.toContain("child_situation_observations");
  });
});
