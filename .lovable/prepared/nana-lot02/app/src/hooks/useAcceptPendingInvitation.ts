import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { acceptStoredFamilyInvitation, getPendingInvitation } from "@/lib/familyInvitations";
import { acceptancePhase } from "@/lib/familyAuthorization";

/** Préparé : demande prise en compte ne signifie pas accès accordé. */
export const useAcceptPendingInvitation = () => {
  const { user } = useAuth();
  const doneForRef = useRef<string | null>(null);
  useEffect(() => {
    const token = getPendingInvitation();
    if (!user?.id || !token) return;
    const key = `${user.id}:${user.email_confirmed_at ?? ""}:${token}`;
    if (doneForRef.current === key) return;
    doneForRef.current = key;
    let cancelled = false;
    void acceptStoredFamilyInvitation().then(result => {
      if (cancelled || !result) return;
      if (acceptancePhase(result) === "awaiting_owner") {
        toast.info("Ton invitation attend la validation du propriétaire. Aucun accès n’est accordé automatiquement.");
      } else if (result.reason === "email_not_confirmed" || result.reason === "email_mismatch") {
        toast.info("Connecte-toi avec l’adresse confirmée qui a reçu cette invitation.");
      }
    }).catch(() => {
      doneForRef.current = null;
      if (!cancelled) toast.info("L’invitation n’a pas pu être vérifiée. Tu peux réessayer avec ton lien.");
    });
    return () => { cancelled = true; };
  }, [user?.id, user?.email_confirmed_at]);
};
