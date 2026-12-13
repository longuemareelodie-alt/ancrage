import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PaymentSuccess from "@/pages/PaymentSuccess";
const state = vi.hoisted(() => ({ premium: false }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "simulation" }, loading: false }) }));
vi.mock("@/lib/feedback", () => ({ haptic: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { is_premium: state.premium, first_name: "" }, error: null }) }) }) }) } }));
describe("purchase success requires account access", () => {
  beforeEach(() => { cleanup(); state.premium = false; });
  const open = () => render(<MemoryRouter initialEntries={["/payment-success?payment_id=tr_simulation"]}><Routes><Route path="/payment-success" element={<PaymentSuccess />} /><Route path="/payment-pending" element={<div>VERIFICATION_REQUIRED</div>} /></Routes></MemoryRouter>);
  it("a payment id alone does not claim active access", async () => {
    open();
    await waitFor(() => expect(screen.getByText("VERIFICATION_REQUIRED")).toBeInTheDocument());
    expect(screen.queryByText(/Ton accès Éclosia est actif/)).not.toBeInTheDocument();
  });
  it("a server-confirmed premium profile can enter the app", async () => {
    state.premium = true;
    open();
    await waitFor(() => expect(screen.getByText(/Ton accès Éclosia est actif/)).toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Explorer mon espace" })).toHaveAttribute("href", "/dashboard");
  });
});
