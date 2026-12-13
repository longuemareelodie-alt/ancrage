/** NON EXÉCUTÉ. Comptes fictifs précréés via Auth dans un serveur local jetable uniquement. */
import { describe, it, expect } from 'vitest';
import { createClient } from '@supabase/supabase-js';
const enabled = process.env.NANA_ALLOW_LOCAL_SERVER_TESTS === '1';
const suite = enabled ? describe : describe.skip;
suite('LOT02 serveur local jetable — scénarios ciblés', () => {
  const target = process.env.NANA_LOCAL_TEST_URL;
  let fixtures: any;
  function clients() {
    if (!target || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(target).hostname)) {
      throw new Error('Tests interdits hors serveur local jetable.');
    }
    if (!process.env.NANA_LOCAL_TEST_ANON_KEY || !process.env.NANA_LOCAL_TEST_FIXTURES) throw new Error('Fixtures locales requises.');
    fixtures = JSON.parse(process.env.NANA_LOCAL_TEST_FIXTURES);
    return createClient(target, process.env.NANA_LOCAL_TEST_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  async function login(name: string) {
    const c = clients();
    const { error } = await c.auth.signInWithPassword(fixtures.accounts[name]);
    if (error) throw new Error(`Connexion du compte fictif ${name} refusée.`);
    return c;
  }
  it('Une adresse différente ne peut accepter le jeton personnel', async () => {
    const c = await login('other');
    const { data, error } = await c.rpc('accept_family_invitation', { _token: fixtures.tokens.valid });
    expect(error).toBeNull(); expect(data).toMatchObject({ accepted: false, reason: 'email_mismatch' });
  });
  it('Une identité non confirmée est refusée', async () => {
    const c = clients(); // JWT local unconfirmed fourni par le harnais Auth, pas créé ici.
    expect((await c.auth.setSession(fixtures.unconfirmedSession)).error).toBeNull();
    const { data } = await c.rpc('accept_family_invitation', { _token: fixtures.tokens.unconfirmed });
    expect(data).toMatchObject({ accepted: false, reason: 'email_not_confirmed' });
  });
  it('Un jeton expiré ne crée aucune adhésion', async () => {
    const c = await login('guest');
    const { data } = await c.rpc('accept_family_invitation', { _token: fixtures.tokens.expired });
    expect(data).toMatchObject({ accepted: false, reason: 'not_valid' });
  });
  it('Un jeton révoqué ne peut être réactivé', async () => {
    const c = await login('guest');
    const { data } = await c.rpc('accept_family_invitation', { _token: fixtures.tokens.revoked });
    expect(data).toMatchObject({ accepted: false, reason: 'revoked' });
  });
  it('Acceptation, confirmation propriétaire, permissions et révocation restent distinctes', async () => {
    const guest = await login('guest'); const owner = await login('owner');
    const accepted = await guest.rpc('accept_family_invitation', { _token: fixtures.tokens.valid });
    expect(accepted.error).toBeNull(); expect(accepted.data).toMatchObject({ accepted: true, membership_status: 'pending_review' });
    const id = accepted.data.membership_id;
    const before = await owner.rpc('get_family_management', { _household_id: fixtures.household });
    expect(before.data.permissions.filter((p: any) => p.membership_id === id)).toHaveLength(0);
    const selfApproval = await guest.rpc('activate_family_membership', { _membership_id: id });
    expect(selfApproval.error).not.toBeNull();
    const approval = await owner.rpc('activate_family_membership', { _membership_id: id });
    expect(approval.data).toMatchObject({ success: true });
    const afterApproval = await owner.rpc('get_family_management', { _household_id: fixtures.household });
    expect(afterApproval.data.permissions.filter((p: any) => p.membership_id === id)).toHaveLength(0);
    const crossProfile = await owner.rpc('grant_family_permission', { _membership_id: id, _profile_id: fixtures.otherProfile, _category: 'sante', _operation: 'read' });
    expect(crossProfile.error).not.toBeNull();
    const grant = await owner.rpc('grant_family_permission', { _membership_id: id, _profile_id: fixtures.profile, _category: 'sante', _operation: 'read' });
    expect(grant.data).toMatchObject({ success: true });
    const oldPermission = grant.data.id;
    const revoke = await owner.rpc('revoke_family_membership', { _membership_id: id });
    expect(revoke.data).toMatchObject({ success: true });
    const ineffective = await guest.rpc('can_family_access', { _owner_user_id: fixtures.ownerUserId, _profile_id: fixtures.profile, _category: 'sante', _operation: 'read' });
    expect(ineffective.data).toBe(false);
    const history = await owner.rpc('get_family_management', { _household_id: fixtures.household });
    const preserved = history.data.permissions.find((p: any) => p.id === oldPermission);
    expect(preserved).toBeDefined();
    expect(preserved.revoked_at).toBeTruthy();
    const again = await guest.rpc('accept_family_invitation', { _token: fixtures.tokens.valid });
    expect(again.data).toMatchObject({ accepted: false, reason: 'revoked' });
  });
  it('Un administrateur familial invité ne décide pas à la place du propriétaire', async () => {
    const admin = await login('familyAdmin');
    const result = await admin.rpc('grant_family_permission', { _membership_id: fixtures.otherMembership, _profile_id: fixtures.profile, _category: 'sante', _operation: 'read' });
    expect(result.error).not.toBeNull();
  });
  it('Une validation concurrente ne restaure pas un membre révoqué', async () => {
    const owner = await login('owner');
    await Promise.all([
      owner.rpc('activate_family_membership', { _membership_id: fixtures.raceMembership }),
      owner.rpc('revoke_family_membership', { _membership_id: fixtures.raceMembership }),
    ]);
    const state = await owner.rpc('get_family_management', { _household_id: fixtures.household });
    expect(state.error).toBeNull();
    expect(state.data.memberships.find((m: any) => m.id === fixtures.raceMembership)).toMatchObject({ status: 'revoked' });
    expect(state.data.permissions.filter((p: any) => p.membership_id === fixtures.raceMembership && p.revoked_at === null)).toHaveLength(0);
  });
  it('Les mutations directes et EXECUTE anonyme sont refusés', async () => {
    const guest = await login('guest');
    const mutation = await guest.from('family_invitations').update({ status: 'accepted' }).eq('id', fixtures.invitationId);
    expect(mutation.error).not.toBeNull();
    const anonymous = clients();
    expect((await anonymous.rpc('activate_family_membership', { _membership_id: fixtures.otherMembership })).error).not.toBeNull();
    const preview = await anonymous.rpc('get_family_invitation_by_token', { _token: fixtures.tokens.publicPreview });
    expect(preview.error).toBeNull();
    expect(preview.data).toMatchObject({ found: true });
    expect(preview.data).not.toHaveProperty('personal_note');
    expect(preview.data).not.toHaveProperty('invited_email');
    expect(preview.data).not.toHaveProperty('inviter_first_name');
  });
});
