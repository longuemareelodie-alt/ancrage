import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { format } from "date-fns";
import type { ReactNode } from "react";

/** Base simulée : aucune lecture ni écriture ne part vers le vrai serveur. */
const db = vi.hoisted(() => ({
  rows: {} as Record<string, any[]>,
  read: [] as string[],
  writes: [] as { table: string; kind: string; row: any }[],
  refuse: false,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "moi" } } }), getSession: async () => ({ data: { session: null }, error: null }) },
    rpc: async () => ({ data: [], error: null }),
    from: (table: string) => {
      let write: { kind: string; row: any } | null = null;
      const result = () => {
        if (!write) {
          db.read.push(table);
          return { data: db.rows[table] ?? [], error: null };
        }
        return db.refuse ? { data: null, error: new Error("refused") } : { data: [{ id: "new" }], error: null };
      };
      const chain: any = {};
      for (const m of ["select", "eq", "in", "gte", "lte", "lt", "not", "order", "limit", "or"]) chain[m] = () => chain;
      for (const kind of ["insert", "update", "upsert"]) {
        chain[kind] = (row: any) => { write = { kind, row }; db.writes.push({ table, kind, row }); return chain; };
      }
      chain.maybeSingle = async () => ({ ...result(), data: result().data?.[0] ?? null });
      chain.then = (resolve: any, reject: any) => Promise.resolve(result()).then(resolve, reject);
      return chain;
    },
  },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "moi" } }) }));
vi.mock("@/hooks/useVoiceDictation", () => ({ useVoiceDictation: () => ({ status: "idle", start: vi.fn(), stop: vi.fn() }) }));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

import HelpNowBlock from "@/components/pulse/HelpNowBlock";
import { helpNow, type HelpContext } from "@/lib/helpNow";
import { useNextAction } from "@/hooks/useNextAction";

const today = format(new Date(), "yyyy-MM-dd");
const task = (id: string, title: string, extra = {}) => ({ id, title, done: false, due_date: today, priority: "normal", ...extra });
const ctx: HelpContext = {
  family: [{ id: "lea", first_name: "Léa" }, { id: "nino", first_name: "Nino" }],
  contacts: [], supports: [], next: null, today, tasks: [], commitments: [], energy: null,
};
const answer = (input: string, extra: Partial<HelpContext> = {}) => {
  const result = helpNow(input, { ...ctx, ...extra });
  if (result.type !== "answer") throw new Error("question inattendue");
  return result;
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => {
  db.rows = {};
  db.read = [];
  db.writes = [];
  db.refuse = false;
});
afterEach(cleanup);

/** Décrit une situation puis choisit « En faire une tâche ». */
const askForTask = async () => {
  render(<HelpNowBlock next={null} />, { wrapper });
  fireEvent.click(screen.getByRole("button", { name: "Écrire" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "faire les courses" } });
  await waitFor(() => expect(screen.getByRole("button", { name: "M'aider" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "M'aider" }));
  fireEvent.click(await screen.findByRole("button", { name: /En faire une tâche/ }));
};

describe("Rien sans confirmation, rien d'annoncé sans enregistrement", () => {
  it("n'écrit rien avant « Confirmer », ni après « Annuler »", async () => {
    await askForTask();
    expect(screen.getByLabelText("Titre de la tâche")).toHaveValue("faire les courses");
    expect(db.writes).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(db.writes).toEqual([]);
  });

  it("crée la tâche confirmée dans les tâches existantes, sans rappel non demandé", async () => {
    await askForTask();
    fireEvent.click(screen.getByRole("button", { name: "Demain" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    expect(await screen.findByText("Tâche « faire les courses » ajoutée.")).toBeInTheDocument();
    expect(db.writes).toHaveLength(1);
    expect(db.writes[0]).toMatchObject({ table: "todo_items", kind: "insert", row: { user_id: "moi", title: "faire les courses" } });
    expect(db.writes[0].row.reminder_sent_at).toBeTruthy();
  });

  it("n'annonce pas une tâche que le serveur a refusée", async () => {
    db.refuse = true;
    await askForTask();
    fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Rien n'a été enregistré");
    expect(screen.queryByText(/ajoutée\./)).not.toBeInTheDocument();
  });

  it("ne coche pas la prochaine action si l'enregistrement échoue", async () => {
    db.rows.todo_items = [task("t1", "Payer la cantine")];
    const { result } = renderHook(() => useNextAction(null), { wrapper });
    await waitFor(() => expect(result.current.next?.label).toBe("Payer la cantine"));
    db.refuse = true;
    await expect(result.current.complete(result.current.next!)).resolves.toBe(false);
    expect(result.current.next?.label).toBe("Payer la cantine");
  });
});

describe("Le fil des échanges", () => {
  it("retrouve la même demande après avoir ouvert un lien et être revenue", async () => {
    db.rows.todo_items = [task("t1", "Faire les courses du drive")];
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const show = () => render(<QueryClientProvider client={client}><MemoryRouter><HelpNowBlock next={null} /></MemoryRouter></QueryClientProvider>);
    show();
    fireEvent.click(screen.getByRole("button", { name: "Écrire" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "faire les courses" } });
    await waitFor(() => expect(screen.getByRole("button", { name: "M'aider" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "M'aider" }));
    fireEvent.click((await screen.findAllByRole("link", { name: /Déjà dans tes tâches/ }))[0]);
    cleanup();
    show();
    expect((await screen.findAllByRole("link", { name: /Déjà dans tes tâches/ }))[0]).toBeInTheDocument();
  });
});

describe("Ce qui est déjà noté, et ce qui manque", () => {
  it("retrouve la tâche existante sur le même sujet, pas celle d'un autre enfant", () => {
    const tasks = [task("t1", "Dentiste de Léa"), task("t2", "Dentiste de Nino")];
    const labels = answer("prendre le dentiste pour Léa", { tasks }).known?.map((k) => k.label).join();
    expect(labels).toContain("Dentiste de Léa");
    expect(labels).not.toContain("Nino");
  });

  it("signale l'énergie non notée sans la deviner", () => {
    expect(answer("je suis débordée").missing).toContain("Ton énergie du jour n'est pas notée.");
  });

  it("ne propose de reporter que les tâches souples d'aujourd'hui", () => {
    const tasks = [
      task("souple", "Trier le linge"),
      task("urgente", "Dossier", { priority: "haute" }),
      task("retard", "Impôts", { due_date: "2020-01-01" }),
      task("libre", "Un jour", { due_date: null }),
    ];
    expect(answer("je suis débordée", { tasks, energy: "sature" }).lighten?.map((x) => x.id)).toEqual(["souple"]);
  });
});

describe("Modules masqués et journal privé", () => {
  it("ne renvoie pas vers une carte rangée", () => {
    const result = answer("un papier à retrouver", { hiddenMenu: ["coffre", "budget"] });
    const links = JSON.stringify([result.primary, result.others]);
    expect(links).not.toContain("/famille/coffre");
    expect(links).not.toContain("/budget");
  });

  it("ne lit ni un espace masqué ni le journal", async () => {
    db.rows.profiles = [{ active_spaces: ["famille"], personalization_version: 1 }];
    await askForTask();
    for (const table of ["business_contacts", "personal_goals", "autonomy_supports", "emotion_checkins", "private_journal_entries"]) {
      expect(db.read).not.toContain(table);
    }
    expect(db.read).toContain("family_medical_profiles");
  });
});
