/** LOT 02 appliqué et signatures vérifiées ; aucune dépendance aux lots 02A, 02B ou 03. */
export const FAMILY_LOT02_ENABLED: boolean = true;
export type MembershipStatus = 'pending_review' | 'active' | 'revoked';
export type FamilyCategory = 'agenda' | 'sante' | 'documents' | 'routines' | 'observations' | 'evolution' | 'informations_personnelles';
export type FamilyOperation = 'read' | 'create' | 'update' | 'delete';
export interface AcceptanceResult {
  accepted: boolean;
  reason: string;
  membership_id?: string;
  membership_status?: MembershipStatus;
}
export interface FamilyPermission {
  id: string; membership_id: string; household_id: string; profile_id: string | null;
  category: FamilyCategory; operation: FamilyOperation; revoked_at: string | null;
}
export interface FamilyMembership { id: string; household_id: string; user_id: string; role: string; status: MembershipStatus; invitation_id?: string | null }
export interface FamilyManagement {
  household_id: string;
  memberships: FamilyMembership[];
  profiles: { id: string; first_name: string }[];
  permissions: FamilyPermission[];
  invitations: { id: string; status: string; email: string; accepted_by?: string | null }[];
}
export interface RpcTransport {
  rpc(name: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }>;
}

export function shouldForgetInvitation(result: AcceptanceResult): boolean {
  return result.accepted || ['not_found', 'not_valid', 'revoked', 'membership_already_exists'].includes(result.reason);
}

/** Le succès d’acceptation n’est jamais une preuve de permission. */
export function acceptancePhase(result: AcceptanceResult): 'awaiting_owner' | 'membership_active' | 'rejected' {
  if (!result.accepted || result.membership_status === 'revoked') return 'rejected';
  return result.membership_status === 'active' ? 'membership_active' : 'awaiting_owner';
}

/** Projection pour l’interface seulement ; les RPC et RLS restent l’autorité. */
export function hasExplicitFamilyPermission(
  membership: FamilyMembership, permissions: FamilyPermission[], profileId: string,
  category: FamilyCategory, operation: FamilyOperation, householdProfileIds: readonly string[],
): boolean {
  if (membership.status !== 'active' || !householdProfileIds.includes(profileId)) return false;
  const matches = (p: FamilyPermission, op: FamilyOperation) =>
    p.membership_id === membership.id && p.household_id === membership.household_id && p.revoked_at === null &&
    (p.profile_id === null || p.profile_id === profileId) && p.category === category && p.operation === op;
  return permissions.some(p => matches(p, operation)) &&
    (operation === 'read' || permissions.some(p => matches(p, 'read')));
}

export function createFamilyAuthorizationApi(transport: RpcTransport, invalidate: () => void | Promise<void>, enabled = FAMILY_LOT02_ENABLED) {
  async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
    if (!enabled) throw new Error('La gestion familiale attend la validation du lot 02.');
    const { data, error } = await transport.rpc(name, args);
    if (error) throw new Error(error.message);
    return data as T;
  }
  async function mutate(name: string, args: Record<string, unknown>) {
    const result = await call<{ success: boolean }>(name, args);
    if (!result?.success) throw new Error('La décision n’a pas été confirmée.');
    await invalidate(); // Recharger membres, permissions et profils après confirmation serveur.
    return result;
  }
  return {
    accept: (token: string) => call<AcceptanceResult>('accept_family_invitation', { _token: token }),
    management: (householdId: string) => call<FamilyManagement>('get_family_management', { _household_id: householdId }),
    approve: (id: string) => mutate('activate_family_membership', { _membership_id: id }),
    setRole: (id: string, role: string) => mutate('set_family_member_role', { _membership_id: id, _role: role }),
    grant: (id: string, profileId: string | null, category: FamilyCategory, operation: FamilyOperation) =>
      mutate('grant_family_permission', { _membership_id: id, _profile_id: profileId, _category: category, _operation: operation }),
    revokePermission: (id: string) => mutate('revoke_family_permission', { _permission_id: id }),
    revokeMember: (id: string) => mutate('revoke_family_membership', { _membership_id: id }),
    revokeInvitation: (id: string) => mutate('revoke_family_invitation', { _id: id }),
  };
}

/** Adresse de l’invitation liée à ce compte, pas un nom ou une identité inventés. */
export function familyMemberInvitationEmail(member: FamilyMembership, invitations: FamilyManagement['invitations']): string | null {
  if (!member.invitation_id) return null;
  const matches = invitations.filter(i => i.id === member.invitation_id && i.accepted_by === member.user_id);
  return matches.length === 1 && matches[0].email.trim() ? matches[0].email : null;
}
