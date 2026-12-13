import { describe, it, expect, vi } from 'vitest';
import { acceptancePhase, createFamilyAuthorizationApi, FAMILY_LOT02_ENABLED, familyMemberInvitationEmail, hasExplicitFamilyPermission, type FamilyMembership } from './familyAuthorization';
const member: FamilyMembership = { id: 'm', household_id: 'h', user_id: 'guest', role: 'admin_familial', status: 'active', invitation_id: 'i' };
const invitation = { id: 'i', status: 'pending_review', email: 'alice@example.invalid', accepted_by: 'guest' };
describe('Nana — autorisations transitoires', () => {
  it.each(['management', 'approve', 'setRole', 'grant', 'revokePermission', 'revokeMember', 'revokeInvitation'] as const)('bloque %s avant le SQL, sans appel réseau', async method => {
    const rpc = vi.fn(); const invalidate = vi.fn();
    const api = createFamilyAuthorizationApi({ rpc }, invalidate);
    const actions = { management: () => api.management('h'), approve: () => api.approve('m'), setRole: () => api.setRole('m', 'membre_adulte'), grant: () => api.grant('m', 'p', 'sante', 'read'), revokePermission: () => api.revokePermission('p'), revokeMember: () => api.revokeMember('m'), revokeInvitation: () => api.revokeInvitation('i') };
    expect(FAMILY_LOT02_ENABLED).toBe(false);
    await expect(actions[method]()).rejects.toThrow('validation du lot 02');
    expect(rpc).not.toHaveBeenCalled(); expect(invalidate).not.toHaveBeenCalled();
  });
  it('identifie deux membres à partir de leurs invitations liées, pas de leur ordre', () => {
    const second = { ...member, user_id: 'other', invitation_id: 'j' };
    const invitations = [{ ...invitation, id: 'j', accepted_by: 'other', email: 'bob@example.invalid' }, invitation];
    expect(familyMemberInvitationEmail(member, invitations)).toBe('alice@example.invalid');
    expect(familyMemberInvitationEmail(second, invitations)).toBe('bob@example.invalid');
  });
  it('refuse une identité dont le compte acceptant ne correspond pas', () => {
    expect(familyMemberInvitationEmail(member, [{ ...invitation, accepted_by: 'other' }])).toBeNull();
  });
  it('ne choisit pas arbitrairement une invitation manquante ou ambiguë', () => {
    expect(familyMemberInvitationEmail({ ...member, invitation_id: null }, [invitation])).toBeNull();
    expect(familyMemberInvitationEmail(member, [invitation, invitation])).toBeNull();
  });
  it('une acceptation ancienne ou nouvelle ne prouve pas un accès actif', () => {
    expect(acceptancePhase({ accepted: true, reason: 'ok' })).toBe('awaiting_owner');
    expect(acceptancePhase({ accepted: true, reason: 'awaiting_review', membership_status: 'pending_review' })).toBe('awaiting_owner');
  });
  it('le rôle administrateur ne donne aucun droit implicite', () => {
    expect(hasExplicitFamilyPermission(member, [], 'p', 'sante', 'read', ['p'])).toBe(false);
  });
  it('une permission hors foyer ou révoquée ne s’applique pas', () => {
    const permission = { id: 'perm', household_id: 'other-h', membership_id: member.id, profile_id: 'p', category: 'sante' as const, operation: 'read' as const, revoked_at: null };
    expect(hasExplicitFamilyPermission(member, [permission], 'p', 'sante', 'read', ['p'])).toBe(false);
    expect(hasExplicitFamilyPermission(member, [{ ...permission, household_id: 'h', revoked_at: '2026-12-13' }], 'p', 'sante', 'read', ['p'])).toBe(false);
  });
});
