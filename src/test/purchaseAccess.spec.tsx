import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PaymentSuccess from "@/pages/PaymentSuccess";
const state = vi.hoisted(() => ({ premium: false, refresh: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "simulation" }, loading: false, isPaid: false, refreshEligibility: state.refresh }) }));
vi.mock("@/lib/feedback", () => ({ haptic: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { is_premium: state.premium, first_name: "" }, error: null }) }) }) }) } }));
describe("purchase success requires account access", () => {
  beforeEach(() => { cleanup(); state.premium = false; state.refresh.mockClear(); });
  const open = () => render(<MemoryRouter initialEntries={["/payment-success?payment_id=tr_simulation"]}><Routes><Route path="/payment-success" element={<PaymentSuccess />} /><Route path="/payment-pending" element={<div>VERIFICATION_REQUIRED</div>} /></Routes></MemoryRouter>);
  it("a payment id alone does not claim active access", async () => {
    open();
    await waitFor(() => expect(screen.getByText("VERIFICATION_REQUIRED")).toBeInTheDocument());
    expect(screen.queryByText(/Ton accès Nanãh est actif/)).not.toBeInTheDocument();
    expect(state.refresh).not.toHaveBeenCalled();
  });
  it("a server-confirmed premium profile can enter the app", async () => {
    state.premium = true;
    open();
    await waitFor(() => expect(screen.getByText(/Ton accès Nanãh est actif/)).toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Explorer mon espace" })).toHaveAttribute("href", "/dashboard");
  });
  it("the app re-reads access once the payment is confirmed, so protected pages open", async () => {
    state.premium = true;
    open();
    await waitFor(() => expect(state.refresh).toHaveBeenCalledTimes(1));
  });
});

// The database is the one that opens access: check the latest definition that ships.
const latestFunction = (name: string) => {
  const sql = readdirSync("drizzle/migrations").filter((f) => f.endsWith(".sql")).sort()
    .map((f) => readFileSync(`drizzle/migrations/${f}`, "utf8")).join("\n");
  const start = sql.lastIndexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  return sql.slice(start, sql.indexOf("\n$$;", start));
};

describe("a confirmed payment opens full access", () => {
  it("the server's activation is not cancelled by the profile protection", () => {
    const guard = latestFunction("protect_is_premium");
    expect(guard).toContain("auth.role() IS DISTINCT FROM 'service_role'");
    expect(guard).not.toContain("request.jwt.claim.role");
  });
  it("a payment is not marked done when the profile did not change", () => {
    expect(latestFunction("advance_premium_payment")).toContain("RAISE EXCEPTION 'premium_not_applied'");
  });
});

describe("the return screen can still read a payment once it is confirmed", () => {
  it("recognises the app's payment by its quote, not by the field the confirmation rewrites", () => {
    const check = readFileSync("supabase/functions/check-mollie-payment/index.ts", "utf8");
    expect(check).toContain('.eq("raw->>quote_version", "1")');
    expect(check).not.toContain('.eq("source"');
  });
});
