import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import KlarnaPayButton from "@/components/KlarnaPayButton";
import GuestCheckoutEmailDialog from "@/components/GuestCheckoutEmailDialog";

const startPayment = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMolliePayment", () => ({
  useMolliePayment: () => ({ startPayment, loading: false }),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null }) }));

beforeEach(() => {
  cleanup();
  startPayment.mockReset();
  startPayment.mockResolvedValue(true);
});

describe("Klarna guest purchase", () => {
  it("passes the existing promo and the validated activation email", async () => {
    const user = userEvent.setup();
    render(<KlarnaPayButton promoCode="ELO19" />);
    await user.click(screen.getByRole("button", { name: "Payer en plusieurs fois avec Klarna" }));
    await user.type(screen.getByLabelText(/Email pour activer ton compte/), " Maman@Example.fr ");
    await user.type(screen.getByLabelText(/Adresse/), "12 rue des Lilas");
    await user.type(screen.getByLabelText(/Code postal/), "75001");
    await user.type(screen.getByLabelText(/Ville/), "Paris");
    await user.click(screen.getByRole("button", { name: "Continuer vers Klarna" }));
    expect(startPayment).toHaveBeenCalledWith(expect.objectContaining({
      promoCode: "ELO19",
      guestEmail: "maman@example.fr",
      method: "klarna",
    }));
  });

  it("does not call the payment service without a valid guest email", async () => {
    const user = userEvent.setup();
    render(<KlarnaPayButton promoCode="ELO19" />);
    await user.click(screen.getByRole("button", { name: "Payer en plusieurs fois avec Klarna" }));
    await user.type(screen.getByLabelText(/Email pour activer ton compte/), "maman@example");
    await user.type(screen.getByLabelText(/Adresse/), "12 rue des Lilas");
    await user.type(screen.getByLabelText(/Code postal/), "75001");
    await user.type(screen.getByLabelText(/Ville/), "Paris");
    await user.click(screen.getByRole("button", { name: "Continuer vers Klarna" }));
    expect(startPayment).not.toHaveBeenCalled();
  });
});

describe("Guest email dialog", () => {
  it("submits a normalized email to the existing payment flow", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<GuestCheckoutEmailDialog open onOpenChange={vi.fn()} onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText("Adresse email"), " Maman@Example.fr ");
    await user.click(screen.getByRole("button", { name: "Continuer vers le paiement" }));
    expect(onSubmit).toHaveBeenCalledWith("maman@example.fr");
  });
});
