import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

type Call = { table: string; method: string; args: unknown[] };
type Result = { data?: unknown; error?: unknown; count?: number };

const mock = vi.hoisted(() => ({
  uid: "a" as string | null,
  calls: [] as Call[],
  rpc: vi.fn(),
  toast: vi.fn(),
  celebrate: vi.fn(),
  answer: (() => ({ data: [], error: null })) as (table: string, calls: Call[]) => Result | Promise<Result>,
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const own: Call[] = [];
    const builder: any = new Proxy({}, {
      get: (_, method: string) => {
        if (method === "then") {
          return (resolve: (r: Result) => unknown, reject: (e: unknown) => unknown) =>
            Promise.resolve(mock.answer(table, own)).then(resolve, reject);
        }
        return (...args: unknown[]) => {
          const call = { table, method, args };
          own.push(call);
          mock.calls.push(call);
          return builder;
        };
      },
    });
    return builder;
  };
  const user = () => (mock.uid ? { id: mock.uid } : null);
  return {
    supabase: {
      from,
      rpc: mock.rpc,
      auth: {
        getSession: async () => ({ data: { session: mock.uid ? { user: user() } : null }, error: null }),
        getUser: async () => ({ data: { user: user() }, error: null }),
      },
    },
  };
});

vi.mock("@/contexts/AuthContext", () => {
  const stable = new Map<string, { id: string }>();
  return {
    useAuth: () => {
      if (mock.uid && !stable.has(mock.uid)) stable.set(mock.uid, { id: mock.uid });
      return {
        user: mock.uid ? stable.get(mock.uid)! : null,
        loading: false, isPaid: true, eligibilityPhase: "ready",
        refreshEligibility: async () => {},
      };
    },
  };
});
vi.mock("@/hooks/use-toast", () => ({ toast: mock.toast, useToast: () => ({ toast: mock.toast }) }));
vi.mock("@/lib/gentleBadges", async (original) => ({ ...(await original<object>()), celebrate: mock.celebrate }));

// Habillage des écrans : sans rapport avec les moments, remplacé par du vide.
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

import { MOMENT_KEYS, deviceTimeZone, fetchMoments } from "@/lib/personalContext";
import MesBadges from "@/pages/moi/MesBadges";
import MoiEmotions from "@/pages/moi/MoiEmotions";
import Aujourdhui from "@/pages/Aujourdhui";
import Checkin from "@/pages/Checkin";

const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const OLD_BADGES = ["first_checkin", "checkins_10"];
let history: Record<string, string[]>;
let readError: Error | null;

/** Imite la base : filtre par compte et par clés, comme la requête réelle. */
const badges = (calls: Call[]): Result => {
  if (readError) return { data: null, error: readError };
  const uid = calls.find((c) => c.method === "eq" && c.args[0] === "user_id")?.args[1] as string;
  const keys = calls.find((c) => c.method === "in")?.args[1] as string[];
  return { data: (history[uid] ?? []).filter((k) => keys.includes(k)).map((badge_key) => ({ badge_key })), error: null };
};

beforeEach(() => {
  cleanup();
  mock.uid = "a";
  mock.calls = [];
  mock.rpc.mockReset().mockResolvedValue({ data: [], error: null });
  mock.toast.mockReset();
  mock.celebrate.mockReset();
  localStorage.clear();
  history = { a: [...OLD_BADGES, "first_journal", "week_emotions"], b: ["first_child"] };
  readError = null;
  mock.answer = (table, calls) => (table === "user_badges" ? badges(calls) : { data: [], error: null, count: 0 });
});

const writes = () => mock.calls.filter((c) => ["insert", "update", "upsert", "delete"].includes(c.method));

describe("Lecture durable des petits moments", () => {
  it("synchronise avec le fuseau de l'appareil puis lit seulement l'historique du compte", async () => {
    localStorage.setItem("eclosia_gentle_badges", JSON.stringify(["first_pdf"]));
    expect(await fetchMoments("a")).toEqual({ keys: ["first_journal", "week_emotions"], syncPending: false });
    expect(mock.rpc).toHaveBeenCalledWith("sync_gentle_moments", { _timezone: ZONE });
    expect([...new Set(mock.calls.map((c) => c.table))]).toEqual(["user_badges"]);
    expect(writes()).toEqual([]);
    expect(localStorage.getItem("eclosia_gentle_badges")).toBe('["first_pdf"]');
  });

  it("demande exactement les dix clés, sans les anciens badges", async () => {
    await fetchMoments("a");
    expect(mock.calls.find((c) => c.method === "in")!.args).toEqual(["badge_key", MOMENT_KEYS]);
    expect(MOMENT_KEYS).toHaveLength(10);
    expect(MOMENT_KEYS.filter((k) => OLD_BADGES.includes(k))).toEqual([]);
  });

  it("garde l'historique quand la synchronisation échoue", async () => {
    mock.rpc.mockResolvedValue({ data: null, error: new Error("offline") });
    expect(await fetchMoments("a")).toEqual({ keys: ["first_journal", "week_emotions"], syncPending: true });
  });

  it("n'invente pas de fuseau quand l'appareil n'en déclare pas", async () => {
    const spy = vi.spyOn(Intl, "DateTimeFormat").mockImplementation((() => ({ resolvedOptions: () => ({}) })) as never);
    expect(deviceTimeZone()).toBeNull();
    expect((await fetchMoments("a")).syncPending).toBe(true);
    expect(mock.rpc).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("signale un échec de lecture au lieu de renvoyer zéro moment", async () => {
    readError = new Error("read failed");
    await expect(fetchMoments("a")).rejects.toThrow("read failed");
  });

  it.each([["autre compte", "b"], ["déconnectée", null]])("refuse la lecture si la session est %s", async (_, session) => {
    mock.uid = session;
    await expect(fetchMoments("a")).rejects.toThrow("Le compte connecté a changé");
    expect(mock.rpc).not.toHaveBeenCalled();
    expect(mock.calls).toEqual([]);
  });

  it("rejette la réponse si le compte change pendant la lecture", async () => {
    mock.answer = (_, calls) => { mock.uid = "b"; return badges(calls); };
    await expect(fetchMoments("a")).rejects.toThrow("Le compte connecté a changé");
  });
});

const screenWith = (ui: JSX.Element, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) => {
  const wrap = (node: JSX.Element) => (
    <QueryClientProvider client={client}><MemoryRouter>{node}</MemoryRouter></QueryClientProvider>
  );
  const view = render(wrap(ui));
  return { client, rerender: (next: JSX.Element) => view.rerender(wrap(next)) };
};
const STALE = /derniers moments ne sont peut-être pas encore là/;
const EMPTY = "Ton premier moment arrive bientôt, sans rien forcer.";

describe("Écran « Mes petits moments »", () => {
  it("affiche les moments confirmés", async () => {
    screenWith(<MesBadges />);
    expect(await screen.findByText("2 moments déjà traversés.")).toBeInTheDocument();
    expect(screen.queryByText(STALE)).not.toBeInTheDocument();
  });

  it("annonce une synchronisation incomplète puis reprend", async () => {
    mock.rpc.mockResolvedValue({ data: null, error: new Error("offline") });
    screenWith(<MesBadges />);
    expect(await screen.findByText(STALE)).toBeInTheDocument();
    expect(screen.getByText("2 moments déjà traversés.")).toBeInTheDocument();
    mock.rpc.mockResolvedValue({ data: [], error: null });
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect(screen.queryByText(STALE)).not.toBeInTheDocument());
  });

  it("ne présente pas une liste vide non synchronisée comme un début", async () => {
    history = {};
    mock.rpc.mockResolvedValue({ data: null, error: new Error("offline") });
    screenWith(<MesBadges />);
    expect(await screen.findByText(STALE)).toBeInTheDocument();
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
  });

  it("affiche une erreur sans compteur, puis les moments après reprise", async () => {
    readError = new Error("read failed");
    screenWith(<MesBadges />);
    expect(await screen.findByText(/Je n'ai pas pu retrouver tes moments/)).toBeInTheDocument();
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
    readError = null;
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("2 moments déjà traversés.")).toBeInTheDocument();
  });

  it("conserve les moments confirmés quand une actualisation échoue", async () => {
    const { client } = screenWith(<MesBadges />);
    await screen.findByText("2 moments déjà traversés.");
    readError = new Error("read failed");
    await client.refetchQueries();
    expect(await screen.findByText(STALE)).toBeInTheDocument();
    expect(screen.getByText("2 moments déjà traversés.")).toBeInTheDocument();
  });

  it("ne montre jamais les moments du compte précédent", async () => {
    const { rerender } = screenWith(<MesBadges />);
    await screen.findByText("2 moments déjà traversés.");
    mock.uid = "b";
    rerender(<MesBadges />);
    expect(screen.queryByText("2 moments déjà traversés.")).not.toBeInTheDocument();
    expect(await screen.findByText("1 moment déjà traversé.")).toBeInTheDocument();
  });
});

const inserted = () => mock.calls.filter((c) => c.table === "emotion_checkins" && c.method === "insert").map((c) => c.args[0]);
const profileUpdates = () => mock.calls.filter((c) => c.table === "profiles" && c.method === "update");
const failInsert = () => {
  mock.answer = (table, calls) =>
    table === "emotion_checkins" && calls.some((c) => c.method === "insert")
      ? { data: null, error: new Error("insert failed") }
      : { data: [], error: null, count: 0 };
};
const FAILED = { description: "Je n'ai pas pu enregistrer. Réessaie dans un instant." };

const points = [
  {
    name: "Aujourd'hui",
    emotion: "stable",
    act: async () => {
      screenWith(<Aujourdhui />);
      fireEvent.click(screen.getByRole("button", { name: /Mon humeur/ }));
      fireEvent.click(screen.getByRole("button", { name: /Ça va/ }));
    },
  },
  {
    name: "Mes émotions",
    emotion: "submergee",
    act: async () => {
      screenWith(<MoiEmotions />);
      fireEvent.click(screen.getByRole("button", { name: /Submergée/ }));
    },
  },
  {
    name: "Check-in, choix direct",
    emotion: "anxieuse",
    act: async () => {
      screenWith(<Checkin />);
      fireEvent.click(await screen.findByRole("button", { name: /Anxieuse/ }));
    },
  },
  {
    name: "Check-in, reprise après paiement",
    emotion: "anxieuse",
    act: async () => {
      localStorage.setItem("ancrage:pendingCheckin", JSON.stringify({ emotionId: "anxieuse", savedAt: Date.now() }));
      screenWith(<Checkin />);
    },
  },
];

describe.each(points)("Enregistrement du ressenti : $name", ({ emotion, act }) => {
  it("envoie le compte connecté et le fuseau de l'appareil", async () => {
    await act();
    await waitFor(() => expect(profileUpdates().length).toBeGreaterThan(0));
    expect(inserted()).toEqual([expect.objectContaining({ user_id: "a", emotion, device_timezone: ZONE })]);
    expect(mock.toast).not.toHaveBeenCalledWith(FAILED);
  });

  it("annonce l'échec sans rien présenter comme enregistré", async () => {
    failInsert();
    await act();
    await waitFor(() => expect(mock.toast).toHaveBeenCalledWith(FAILED));
    expect(profileUpdates()).toEqual([]);
    expect(mock.celebrate).not.toHaveBeenCalled();
    expect(mock.toast).toHaveBeenCalledTimes(1);
  });
});

it("garde le choix en attente si la reprise après paiement échoue", async () => {
  failInsert();
  await points[3].act();
  await waitFor(() => expect(mock.toast).toHaveBeenCalledWith(FAILED));
  expect(localStorage.getItem("ancrage:pendingCheckin")).toContain("anxieuse");
});
