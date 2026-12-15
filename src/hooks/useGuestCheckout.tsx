import { useState } from "react";
import GuestCheckoutEmailDialog from "@/components/GuestCheckoutEmailDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useMolliePayment } from "@/hooks/useMolliePayment";

/**
 * Buy-button entry point for pages a signed-out visitor can reach: a guest is
 * asked for the activation email first, a signed-in account goes straight to
 * checkout. Render `guestDialog` once in the page.
 */
export const useGuestCheckout = () => {
  const { user } = useAuth();
  const { startPayment, loading } = useMolliePayment();
  const [open, setOpen] = useState(false);
  const [pendingPromo, setPendingPromo] = useState<string | null>(null);

  const startCheckout = (promoCode?: unknown) => {
    const promo = typeof promoCode === "string" ? promoCode : null;
    if (user) {
      void startPayment({ promoCode: promo });
      return;
    }
    setPendingPromo(promo);
    setOpen(true);
  };

  const guestDialog = (
    <GuestCheckoutEmailDialog
      open={open}
      onOpenChange={setOpen}
      onSubmit={(guestEmail) => startPayment({ promoCode: pendingPromo, guestEmail })}
      loading={loading}
    />
  );

  return { startCheckout, loading, guestDialog };
};
