/** Contrôle complémentaire d’envoi ; l’identité du propriétaire est vérifiée par getCaller et la requête. */
export function canSendFamilyInvitation(invitation: { status: string; expires_at: string; revoked_at: string | null }, now: number): boolean {
  const expires = Date.parse(invitation.expires_at);
  return invitation.status === 'pending' && invitation.revoked_at === null && Number.isFinite(expires) && expires > now;
}
