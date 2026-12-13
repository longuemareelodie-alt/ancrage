import { useEffect, useRef, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { acceptStoredFamilyInvitation, getPendingInvitation, subscribePendingInvitation } from "@/lib/familyInvitations";
import { acceptancePhase } from "@/lib/familyAuthorization";

/**
 * Dès qu'une session existe, on consomme discrètement l'invitation gardée
 * de côté. Aucune interface : la personne n'a rien à confirmer deux fois.
 */
export const useAcceptPendingInvitation = () => {
  const { user } = useAuth();
  const token = useSyncExternalStore(subscribePendingInvitation, getPendingInvitation, () => null);
  const doneForRef = useRef(new Set<string>());
  const accountRef = useRef(user?.id);
  accountRef.current = user?.id;

  useEffect(() => {
    accountRef.current = user?.id;
    return () => { accountRef.current = undefined; };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !token) return;
    const accountId = user.id;
    const key = `${accountId}:${user.email_confirmed_at ?? ""}:${token}`;
    if (doneForRef.current.has(key)) return;
    doneForRef.current.add(key);
    // RPC historique conservée ; aucune RPC de gestion du lot 02 n’est appelée ici.
    void acceptStoredFamilyInvitation(token).then(result => {
      if (!result || accountRef.current !== accountId) return;
      if (acceptancePhase(result) === "awaiting_owner") {
        toast.info("Ton invitation a été prise en compte. Elle ne donne aucun accès automatique.");
      } else if (["email_not_confirmed", "email_mismatch"].includes(result.reason)) {
        toast.info("Connecte-toi avec l’adresse confirmée qui a reçu cette invitation.");
      }
    }).catch(() => {
      doneForRef.current.delete(key);
      if (accountRef.current === accountId) toast.info("L’invitation n’a pas pu être vérifiée. Tu peux réessayer avec ton lien.");
    });
  }, [user?.id, user?.email_confirmed_at, token]);
};
