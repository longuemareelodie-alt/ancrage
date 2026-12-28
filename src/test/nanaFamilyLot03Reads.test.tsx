import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mocks = vi.hoisted(() => ({ from: vi.fn(), storage: { from: vi.fn() }, access: { isShared: true }, user: { id: "guest" } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("@/lib/familyProfiles", () => ({ getOwnedOrSharedFamilyProfile: vi.fn(async () => ({ profile: { id: "child", user_id: "owner", first_name: "Léa", relation: "Enfant", birth_date: null, blood_type: "", allergies: "", diagnoses: "", current_treatments: "", medical_history: "", doctor_name: "", doctor_phone: "" }, isShared: mocks.access.isShared })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from, storage: mocks.storage } }));

import DocumentsProfil from "@/pages/DocumentsProfil";
import CarnetMedical from "@/pages/CarnetMedical";

const documentRow = { id: "doc", profile_id: "child", file_name: "analyse.pdf", storage_path: "owner/child/analyse.pdf", mime_type: "application/pdf", size_bytes: 10, created_at: "2026-12-13", doc_type: "analyse", issued_date: null, expiry_date: null, doctor_name: null, notes: null, is_favorite: false };
const eventRow = { id: "event", profile_id: "child", event_date: "2026-12-13", event_type: "consultation", title: "Contrôle", practitioner: null, location: null, description: null, document_id: null };

afterEach(() => cleanup());

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.access.isShared = true;
  mocks.from.mockImplementation((table: string) => {
    const result = { data: table === "family_medical_documents" ? [documentRow] : [eventRow], error: null };
    const chain: Record<string, unknown> = {};
    for (const method of ["select", "eq", "order", "update", "delete", "insert"]) chain[method] = vi.fn().mockReturnValue(chain);
    chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
    return chain;
  });
  mocks.storage.from.mockReturnValue({ download: vi.fn().mockResolvedValue({ data: new Blob(["pdf"], { type: "application/pdf" }), error: null }) });
  URL.createObjectURL = vi.fn(() => "blob:fictif");
  URL.revokeObjectURL = vi.fn();
});

describe("Vues partagées du lot 03", () => {
  it("documents : lecture et téléchargement sans actions de modification", async () => {
    render(<MemoryRouter initialEntries={["/famille/child/documents"]}><Routes><Route path="/famille/:profileId/documents" element={<DocumentsProfil />} /></Routes></MemoryRouter>);
    await screen.findByText("analyse.pdf");
    expect(screen.queryByRole("button", { name: "Modifier" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ajouter" })).not.toBeInTheDocument();
    const preview = screen.getAllByRole("button").find((button) => button.querySelector("svg.lucide-eye"));
    expect(preview).toBeDefined();
    fireEvent.click(preview!);
    await waitFor(() => expect(mocks.storage.from).toHaveBeenCalledWith("family-medical-docs"));
  });

  it("carnet : les entrées restent lisibles sans ajout, modification ni suppression", async () => {
    render(<MemoryRouter initialEntries={["/famille/child/carnet"]}><Routes><Route path="/famille/:profileId/carnet" element={<CarnetMedical />} /></Routes></MemoryRouter>);
    await screen.findByText("Contrôle");
    expect(screen.queryByRole("button", { name: "Ajouter" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Modifier" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Supprimer" })).not.toBeInTheDocument();
  });
});
