import { FunctionsHttpError } from "@supabase/supabase-js";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { isValidCheckoutEmail } from "@/lib/checkoutEmail";

interface StartPaymentOptions {
  promoCode?: string | null;
  /** Override the redirect URL after Mollie checkout. */
  redirectUrl?: string;
  /**
   * Email to use when the visitor is NOT authenticated (guest checkout).
   * Required when `user` is null. Ignored when a session exists — the
   * authed email is always used in that case.
   */
  guestEmail?: string;
  /** Force a single Mollie payment method (e.g. "klarna"). */
  method?: string;
  /** Billing address (required by Klarna). */
  billingAddress?: {
    givenName?: string;
    familyName?: string;
    streetAndNumber: string;
    postalCode: string;
    city: string;
    country: string;
  };
}

export const useMolliePayment = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);

  const startPayment = async (options: StartPaymentOptions = {}) => {
    const product = "premium" as const;
    const promoCode = options.promoCode?.trim() || null;
    const guestEmail = options.guestEmail?.trim().toLowerCase() || null;

    // No Mollie payment may be opened without an activation email for guests.
    if (!user && !isValidCheckoutEmail(guestEmail)) {
      toast.error("Renseigne une adresse email valide avant de continuer vers le paiement.");
      return false;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "create-mollie-payment",
        {
          body: {
            redirectUrl:
              options.redirectUrl ?? `${window.location.origin}/payment-pending`,
            promoCode,
            product,
            // Server ignores guestEmail when a session is present. For guests,
            // this validated email is required to activate the account.
            guestEmail: user ? undefined : guestEmail,
            method: options.method,
            billingAddress: options.billingAddress,
          },
        }
      );

      let structuredError = (data as { error?: string } | null)?.error ?? null;
      if (error instanceof FunctionsHttpError) {
        const details = await error.context.clone().json().catch(() => null);
        structuredError = details?.error ?? structuredError;
      }

      if (structuredError === "promo_not_allowed_for_product") {
        toast.error("Les codes promo ne sont pas applicables sur cette offre.");
        return false;
      }

      if (structuredError === "invalid_promo_code") {
        toast.error("Code promo invalide.");
        return false;
      }

      // The calling form explains it and offers to sign in.
      if (structuredError === "account_exists") return "account_exists" as const;

      if (structuredError === "guest_email_required") {
        toast.error("Email invalide. Vérifie l'orthographe.");
        return false;
      }

      if (error) {
        console.error("Payment function error:", error);
        toast.error("Erreur lors de la création du paiement. Réessaie.");
        return false;
      }

      if (data?.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return true;
      }
      toast.error("Impossible d'obtenir le lien de paiement.");
      return false;
    } catch (err) {
      console.error("Payment error:", err);
      toast.error("Une erreur est survenue. Réessaie.");
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { startPayment, loading };
};
