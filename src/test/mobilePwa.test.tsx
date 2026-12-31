import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const db = vi.hoisted(() => ({ failed: true, writes: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => {
  const chain: any = {};
  for (const method of ["select", "eq", "order", "limit", "or", "gte", "lte"]) chain[method] = () => chain;
  chain.upsert = db.writes;
  chain.maybeSingle = async () => ({ data: null, error: db.failed ? new Error("offline") : null });
  chain.then = (resolve: any) => Promise.resolve({ data: [], error: db.failed ? new Error("offline") : null }).then(resolve);
  return chain;
} } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "test-account" } }) }));
vi.mock("@/hooks/usePushNotifications", () => ({ usePushNotifications: () => ({ isSupported: false }) }));
vi.mock("@/hooks/usePulseState", () => ({ BRAIN_STATES: [], usePulseState: () => ({ state: null }) }));
vi.mock("@/hooks/useCopilotProfile", () => ({ useCopilotProfile: () => ({ profile: { preferences: { availableMinutes: null } } }) }));
vi.mock("@/components/moi/PathTimeline", () => ({ default: () => null }));
import SanteFicheMedicale from "@/pages/SanteFicheMedicale";
import FriseEvolution from "@/pages/FriseEvolution";
import NotificationPreferences from "@/components/settings/NotificationPreferences";
import DayPlanner from "@/components/organisation/DayPlanner";
import ConnectionStatus from "@/components/ConnectionStatus";
import InstallPWAPrompt from "@/components/InstallPWAPrompt";
function show(el: React.ReactNode) { render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{el}</MemoryRouter></QueryClientProvider>); }
beforeEach(() => { db.failed = true; vi.clearAllMocks(); });
afterEach(cleanup);
it.each([
  ["fiche", () => <SanteFicheMedicale />],
  ["frise", () => <FriseEvolution />],
  ["notifications", () => <NotificationPreferences />],
  ["journée", () => <DayPlanner userId="test-account" />],
] as const)("%s : ne laisse pas écrire un formulaire vide si la lecture échoue", async (_name, el) => {
  show(el());
  expect(await screen.findByRole("alert")).toHaveTextContent("Je n'ai pas pu charger");
  expect(screen.queryAllByRole("textbox")).toHaveLength(0);
  expect(db.writes).not.toHaveBeenCalled();
  db.failed = false;
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  await vi.waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
});
it("explique la perte puis le retour du réseau sans annoncer une sauvegarde", () => {
  show(<ConnectionStatus />);
  fireEvent(window, new Event("offline"));
  expect(screen.getByRole("status")).toHaveTextContent("pas encore enregistré");
  fireEvent(window, new Event("online"));
  expect(screen.getByRole("status")).toHaveTextContent("réessayer l'enregistrement");
});
it("installation : ne prétend pas que l'appli est installée après une simple demande", async () => {
  show(<InstallPWAPrompt />);
  const offered = new Event("beforeinstallprompt");
  Object.assign(offered, { prompt: vi.fn(), userChoice: Promise.resolve({ outcome: "accepted" }) });
  fireEvent(window, offered);
  fireEvent.click(screen.getByRole("button", { name: "Installer Nanãh" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Installation demandée");
  expect(screen.queryByText("Tu utilises déjà Nanãh comme une application.")).not.toBeInTheDocument();
  fireEvent(window, new Event("appinstalled"));
  expect(screen.getByText("Tu utilises déjà Nanãh comme une application.")).toBeInTheDocument();
});
