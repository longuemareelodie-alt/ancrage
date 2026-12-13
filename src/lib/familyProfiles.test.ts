import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), maybeSingle: vi.fn(), eq: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: mocks }));

import { getOwnedOrSharedFamilyProfile, listSharedFamilyProfiles, normalizeSharedFamilyProfile } from "@/lib/familyProfiles";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.eq.mockReturnThis();
  mocks.from.mockReturnValue({ select: vi.fn().mockReturnThis(), eq: mocks.eq, maybeSingle: mocks.maybeSingle });
});

describe("Lectures de profils familiaux du lot 03", () => {
  it("lit le propre profil sans appeler la RPC partagée", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { id: "child", user_id: "owner" }, error: null });
    const result = await getOwnedOrSharedFamilyProfile("owner", "child");
    expect(result).toEqual({ profile: { id: "child", user_id: "owner" }, isShared: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("utilise la RPC filtrée quand le profil n'appartient pas au compte", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    mocks.rpc.mockResolvedValue({ data: [{ id: "child", user_id: "owner", first_name: "Léa", allergies: "Arachides" }], error: null });
    const result = await getOwnedOrSharedFamilyProfile("guest", "child");
    expect(result.isShared).toBe(true);
    expect(result.profile).toMatchObject({ id: "child", user_id: "owner", allergies: "Arachides", preferences: "" });
    expect(mocks.rpc).toHaveBeenCalledWith("get_shared_family_profiles");
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "guest");
  });

  it("ignore une ligne partagée sans propriétaire technique vérifiable", () => {
    expect(normalizeSharedFamilyProfile({ id: "child", first_name: "Léa" })).toBeNull();
  });

  it("ne fabrique aucune donnée personnelle pour un partage documents seul", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ id: "child", user_id: "owner", first_name: "Léa" }], error: null });
    expect(await listSharedFamilyProfiles()).toEqual([
      expect.objectContaining({ relation: "", allergies: "", preferences: "", diagnosis_tags: [] }),
    ]);
  });

  it("remonte une erreur de lecture au lieu de la transformer en partage vide", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "refus" } });
    await expect(listSharedFamilyProfiles()).rejects.toThrow("refus");
  });
});
