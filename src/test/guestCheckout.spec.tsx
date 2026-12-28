import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import GuestCheckoutEmailDialog from "@/components/GuestCheckoutEmailDialog";
import { guestCheckoutRefusal } from "../../supabase/functions/_shared/guestCheckout";

const accounts = (rows: unknown[] | null, error: unknown = null) => async () => ({ data: rows, error });

describe("buying without signing in cannot change someone's account", () => {
  it("is refused for an address that already has an account", async () => {
    expect(await guestCheckoutRefusal(true, "a@exemple.fr", accounts([{ user_id: "x" }]))).toEqual({ status: 409, error: "account_exists" });
  });
  it("stays possible for a new customer and for a signed-in one", async () => {
    expect(await guestCheckoutRefusal(true, "neuf@exemple.fr", accounts([]))).toBeNull();
    expect(await guestCheckoutRefusal(false, "a@exemple.fr", accounts([{ user_id: "x" }]))).toBeNull();
  });
  it("opens no payment when the account check fails", async () => {
    expect((await guestCheckoutRefusal(true, "a@exemple.fr", accounts(null, "down")))?.status).toBe(503);
  });
  it("is checked before any payment is created", () => {
    const source = readFileSync("supabase/functions/create-mollie-payment/index.ts", "utf8");
    const check = source.indexOf("guestCheckoutRefusal(isGuest");
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(source.indexOf("api.mollie.com/v2/payments"));
  });
  it("asks the buyer to sign in instead of starting the payment", async () => {
    const onOpenChange = vi.fn();
    render(<MemoryRouter><GuestCheckoutEmailDialog open onOpenChange={onOpenChange} onSubmit={async () => "account_exists"} /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Adresse email"), { target: { value: "a@exemple.fr" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuer vers le paiement" }));
    expect(await screen.findByRole("link", { name: "Me connecter" })).toHaveAttribute("href", "/auth?redirect=/paywall");
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
