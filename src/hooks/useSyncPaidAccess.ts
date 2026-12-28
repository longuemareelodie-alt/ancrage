import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";

/**
 * A payment can be confirmed after the app already read the access status.
 * When a page sees the confirmed access, read it again once, otherwise the next
 * protected page would still send to the paywall.
 */
export const useSyncPaidAccess = (accessConfirmed: boolean) => {
  const { isPaid, refreshEligibility } = useAuth();
  const refreshed = useRef(false);

  useEffect(() => {
    if (!accessConfirmed || isPaid === true || refreshed.current) return;
    refreshed.current = true;
    void refreshEligibility();
  }, [accessConfirmed, isPaid, refreshEligibility]);
};
