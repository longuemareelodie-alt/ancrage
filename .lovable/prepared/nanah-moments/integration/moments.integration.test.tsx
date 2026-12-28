/**
 * Intégration : les écrans préparés parlent à une base PostgreSQL JETABLE (données inventées)
 * à travers PostgREST, avec la migration V2 d'abord absente puis appliquée.
 * Lancé par run.py — ne fait pas partie des tests courants de l'application.
 */
import { execFileSync } from "node:child_process";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const env = vi.hoisted(() => JSON.parse(process.env.ISO!) as {
  api: string; sock: string; port: string; db: string; phase: "avant" | "apres";
  users: Record<"A" | "B", string>; tokens: Record<"A" | "B", string>;
});
const state = vi.hoisted(() => ({ who: "A" as "A" | "B", toast: vi.fn() }));

vi.mock("@/integrations/supabase/client", async () => {
  const { PostgrestClient } = await import("@supabase/postgrest-js");
  const client = () => new PostgrestClient(env.api, { headers: { Authorization: `Bearer ${env.tokens[state.who]}` } });
  const user = () => ({ id: env.users[state.who] });
  return {
    supabase: {
      from: (table: string) => client().from(table),
      rpc: (fn: string, args: object) => client().rpc(fn, args),
      auth: {
        getSession: async () => ({ data: { session: { user: user() } }, error: null }),
        getUser: async () => ({ data: { user: user() }, error: null }),
      },
    },
  };
});
vi.mock("@/contexts/AuthContext", () => {
  const users = { A: { id: env.users.A }, B: { id: env.users.B } };
  return { useAuth: () => ({ user: users[state.who], loading: false, isPaid: true, eligibilityPhase: "ready", refreshEligibility: async () => {} }) };
});
vi.mock("@/hooks/use-toast", () => ({ toast: state.toast, useToast: () => ({ toast: state.toast }) }));
vi.mock("@/lib/gentleBadges", async (original) => ({ ...(await original<object>()), celebrate: () => {} }));
vi.mock("@/components/hub/HubShell", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("@/components/SoftWhisper", () => ({ default: () => null }));
vi.mock("@/components/pulse/PulseBlock", () => ({ default: () => null }));
vi.mock("@/components/PersonalizeBanner", () => ({ default: () => null }));
vi.mock("@/components/QuickBackLinks", () => ({ default: () => null }));
vi.mock("@/components/DiscoveryHint", () => ({ default: () => null }));
vi.mock("@/components/MicroRewardPopup", () => ({ default: () => null }));
vi.mock("@/components/BadgeCelebration", () => ({ default: () => null }));
vi.mock("@/hooks/useTodayFeed", () => ({
  useTodayFeed: () => ({ loading: false, checkedInToday: false, todoCount: 0, now: [], kids: [], firstName: "Test", reload: () => {} }),
}));
vi.mock("@/hooks/useWidgetSync", () => ({ useWidgetSync: () => {} }));
vi.mock("@/hooks/usePulseState", () => ({ BRAIN_STATES: [], usePulseState: () => ({ state: null, save: () => {} }) }));
vi.mock("@/hooks/useMolliePayment", () => ({ useMolliePayment: () => ({ startPayment: () => {}, loading: false }) }));
vi.mock("@/lib/streaks", () => ({ updateStreakAndBadges: async () => null, BADGES: [] }));
vi.mock("@/lib/onboarding", async (original) => ({ ...(await original<object>()), hasCompletedOnboarding: () => true }));

import { fetchMoments } from "@/lib/personalContext";
import MesBadges from "@/pages/moi/MesBadges";
import MoiEmotions from "@/pages/moi/MoiEmotions";
import Aujourdhui from "@/pages/Aujourdhui";
import Checkin from "@/pages/Checkin";

/** Lecture ou préparation côté serveur, uniquement dans la base jetable. */
const sql = (query: string) =>
  execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", env.sock, "-p", env.port, "-U", "postgres", "-d", env.db, "-c", query]).toString().trim();
const A = env.users.A;
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const count = () => Number(sql(`SELECT count(*) FROM emotion_checkins WHERE user_id='${A}'`));
const show = (ui: JSX.Element) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
const FAILED = { description: "Je n'ai pas pu enregistrer. Réessaie dans un instant." };

const points: [string, () => Promise<void>][] = [
  ["Aujourd'hui", async () => {
    show(<Aujourdhui />);
    fireEvent.click(screen.getByRole("button", { name: /Mon humeur/ }));
    fireEvent.click(screen.getByRole("button", { name: /Ça va/ }));
  }],
  ["Mes émotions", async () => {
    show(<MoiEmotions />);
    fireEvent.click(screen.getByRole("button", { name: /Submergée/ }));
  }],
  ["Check-in, choix direct", async () => {
    show(<Checkin />);
    fireEvent.click(await screen.findByRole("button", { name: /Anxieuse/ }));
  }],
  ["Check-in, reprise après paiement", async () => {
    localStorage.setItem("ancrage:pendingCheckin", JSON.stringify({ emotionId: "anxieuse", savedAt: Date.now() }));
    show(<Checkin />);
  }],
];

beforeEach(() => { cleanup(); localStorage.clear(); state.who = "A"; state.toast.mockReset(); });

describe.runIf(env.phase === "avant")("Avant la migration : pourquoi ces fichiers ne doivent pas être intégrés seuls", () => {
  it.each(points)("%s : l'enregistrement échoue et l'échec est annoncé", async (_, act) => {
    const before = count();
    await act();
    await waitFor(() => expect(state.toast).toHaveBeenCalledWith(FAILED));
    expect(count()).toBe(before);
  });
  it("la page des moments n'annonce pas une liste vide comme un début", async () => {
    expect(await fetchMoments(A)).toEqual({ keys: [], syncPending: true });
    show(<MesBadges />);
    expect(await screen.findByText(/derniers moments ne sont peut-être pas encore là/)).toBeInTheDocument();
    expect(screen.queryByText(/Ton premier moment arrive bientôt/)).not.toBeInTheDocument();
  });
});

describe.runIf(env.phase === "apres")("Après la migration V2", () => {
  it.each(points)("%s : la ligne enregistrée porte le compte et le fuseau", async (_, act) => {
    const before = count();
    await act();
    await waitFor(() => expect(count()).toBe(before + 1));
    expect(sql(`SELECT device_timezone FROM emotion_checkins WHERE user_id='${A}' ORDER BY created_at DESC LIMIT 1`)).toBe(ZONE);
    expect(state.toast).not.toHaveBeenCalledWith(FAILED);
  });

  it("sept jours : six anciens, puis une saisie à l'écran, confirmés par le serveur", async () => {
    sql(`DELETE FROM user_badges WHERE user_id='${A}' AND badge_key='week_emotions'`);
    sql(`DELETE FROM emotion_checkins WHERE user_id='${A}'; DELETE FROM user_badges WHERE user_id='${A}' AND badge_key='week_emotions'`);
    for (let day = 1; day <= 6; day++) {
      sql(`INSERT INTO emotion_checkins(user_id,emotion,created_at) VALUES ('${A}','calme', date_trunc('day', now()) - interval '${day} days' + interval '10 hours')`);
    }
    expect((await fetchMoments(A)).keys).not.toContain("week_emotions");
    await points[1][1]();
    await waitFor(() => expect(count()).toBe(7));
    const moments = await fetchMoments(A);
    expect(moments.syncPending).toBe(false);
    expect(moments.keys.sort()).toEqual(["first_emotion", "week_emotions"]);
  });

  it("sources supprimées : l'écran affiche les mêmes moments, sans recalcul ni anciens badges", async () => {
    sql(`DELETE FROM emotion_checkins WHERE user_id='${A}'`);
    show(<MesBadges />);
    expect(await screen.findByText("2 moments déjà traversés.")).toBeInTheDocument();
    expect(sql(`SELECT string_agg(badge_key, ',' ORDER BY badge_key) FROM user_badges WHERE user_id='${A}'`))
      .toBe("checkins_10,first_checkin,first_emotion,week_emotions");
  });

  it("un autre compte ne voit rien de A, et une session différente est refusée", async () => {
    state.who = "B";
    expect((await fetchMoments(env.users.B)).keys).toEqual([]);
    await expect(fetchMoments(A)).rejects.toThrow("Le compte connecté a changé");
  });
});
