import { describe, it, expect, vi } from 'vitest';
import { acceptancePhase, shouldForgetInvitation, hasExplicitFamilyPermission, createFamilyAuthorizationApi, type FamilyPermission } from '../app/src/lib/familyAuthorization';
import { canSendFamilyInvitation } from '../app/supabase/functions/send-family-invitation/invitationSendGate';
const active = { id: 'member-a', household_id: 'household-a', user_id: 'user-a', role: 'admin_familial', status: 'active' as const };
const permission = (operation: 'read' | 'update', changes: Partial<FamilyPermission> = {}): FamilyPermission => ({ id: 'permission-a', membership_id: active.id, household_id: active.household_id, profile_id: 'child-a', category: 'sante', operation, revoked_at: null, ...changes });
describe('Contrat préparé LOT02', () => {
  it('Une acceptation en attente reste soumise au propriétaire', () => {
    expect(acceptancePhase({ accepted: true, reason: 'awaiting_review', membership_status: 'pending_review' })).toBe('awaiting_owner');
  });
  it('Une ancienne réponse accepted sans statut ne prouve pas un accès actif', () => {
    expect(acceptancePhase({ accepted: true, reason: 'ok' })).toBe('awaiting_owner');
  });
  it('Le rôle administrateur ne donne aucun droit automatique', () => {
    expect(hasExplicitFamilyPermission(active, [], 'child-a', 'sante', 'read', ['child-a', 'child-b'])).toBe(false);
  });
  it('Un membre non validé ne bénéficie pas d’une permission', () => {
    expect(hasExplicitFamilyPermission({ ...active, status: 'pending_review' }, [permission('read')], 'child-a', 'sante', 'read', ['child-a', 'child-b'])).toBe(false);
  });
  it('Une permission enfant ne concerne pas un autre enfant', () => {
    expect(hasExplicitFamilyPermission(active, [permission('read')], 'child-b', 'sante', 'read', ['child-a', 'child-b'])).toBe(false);
  });
  it('Une permission explicite foyer couvre ses profils', () => {
    expect(hasExplicitFamilyPermission(active, [permission('read', { profile_id: null })], 'child-a', 'sante', 'read', ['child-a', 'child-b'])).toBe(true);
  });
  it('Une permission d’un autre foyer ne s’applique pas', () => {
    expect(hasExplicitFamilyPermission(active, [permission('read', { household_id: 'household-b' })], 'child-a', 'sante', 'read', ['child-a'])).toBe(false);
  });
  it('Une permission foyer ne couvre pas un profil extérieur', () => {
    expect(hasExplicitFamilyPermission(active, [permission('read', { profile_id: null })], 'outside-child', 'sante', 'read', ['child-a'])).toBe(false);
  });
  it('Une opération d’écriture nécessite aussi la lecture', () => {
    expect(hasExplicitFamilyPermission(active, [permission('update')], 'child-a', 'sante', 'update', ['child-a', 'child-b'])).toBe(false);
    expect(hasExplicitFamilyPermission(active, [permission('update'), permission('read')], 'child-a', 'sante', 'update', ['child-a', 'child-b'])).toBe(true);
  });
  it('La révocation rend la permission inutilisable', () => {
    expect(hasExplicitFamilyPermission(active, [permission('read', { revoked_at: '2026-12-13T00:00:00Z' })], 'child-a', 'sante', 'read', ['child-a', 'child-b'])).toBe(false);
  });
  it('Un membre révoqué ne conserve aucun accès', () => {
    expect(hasExplicitFamilyPermission({ ...active, status: 'revoked' }, [permission('read')], 'child-a', 'sante', 'read', ['child-a', 'child-b'])).toBe(false);
  });
  it('Un jeton révoqué est oublié, une identité non confirmée reste réessayable', () => {
    expect(shouldForgetInvitation({ accepted: false, reason: 'revoked' })).toBe(true);
    expect(shouldForgetInvitation({ accepted: false, reason: 'email_not_confirmed' })).toBe(false);
  });
  it('Une révocation ne rafraîchit les données qu’après confirmation serveur', async () => {
    const invalidate = vi.fn();
    const rpc = vi.fn().mockResolvedValue({ data: { success: true }, error: null });
    await createFamilyAuthorizationApi({ rpc }, invalidate).revokeMember('member-a');
    expect(rpc).toHaveBeenCalledWith('revoke_family_membership', { _membership_id: 'member-a' });
    expect(invalidate).toHaveBeenCalledOnce();
  });
  it('Une décision refusée ne produit pas un faux succès local', async () => {
    const invalidate = vi.fn();
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'Foyer introuvable' } });
    await expect(createFamilyAuthorizationApi({ rpc }, invalidate).approve('member-a')).rejects.toThrow('Foyer introuvable');
    expect(invalidate).not.toHaveBeenCalled();
  });
  it('L’envoi refuse une invitation expirée, révoquée ou déjà acceptée', () => {
    const now = Date.parse('2026-12-13T00:00:00Z');
    const inv = { status: 'pending', expires_at: '2026-12-14T00:00:00Z', revoked_at: null };
    expect(canSendFamilyInvitation(inv, now)).toBe(true);
    expect(canSendFamilyInvitation({ ...inv, status: 'pending_review' }, now)).toBe(false);
    expect(canSendFamilyInvitation({ ...inv, revoked_at: '2026-12-12T00:00:00Z' }, now)).toBe(false);
    expect(canSendFamilyInvitation({ ...inv, expires_at: '2026-12-13T00:00:00Z' }, now)).toBe(false);
  });
});
