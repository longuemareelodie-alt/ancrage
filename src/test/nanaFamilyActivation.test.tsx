import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createFamilyAuthorizationApi, FAMILY_LOT02_ENABLED } from '@/lib/familyAuthorization';
import { FamilyPermissionsPanel } from '@/components/profil/FamilyPermissionsPanel';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: mocks }));
let state: { household_id: string; memberships: any[]; profiles: any[]; permissions: any[]; invitations: any[] };
let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  state = { household_id: 'home-test', memberships: [{ id: 'guest-member', household_id: 'home-test', user_id: 'guest-test', role: 'membre_adulte', status: 'pending_review', invitation_id: 'inv-test' }], profiles: [{ id: 'child-test', first_name: 'Enfant test' }], permissions: [], invitations: [{ id: 'inv-test', status: 'pending_review', email: 'proche@example.invalid', accepted_by: 'guest-test' }] };
  const chain = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'home-test' }, error: null }) };
  mocks.from.mockReturnValue(chain);
  mocks.rpc.mockImplementation(async (name: string, args: any) => {
    if (name === 'get_family_management') return { data: structuredClone(state), error: null };
    if (name === 'activate_family_membership') state.memberships[0].status = 'active';
    if (name === 'grant_family_permission') state.permissions.push({ id: 'perm-test', membership_id: args._membership_id, household_id: 'home-test', profile_id: args._profile_id, category: args._category, operation: args._operation, revoked_at: null });
    if (name === 'revoke_family_permission') state.permissions[0].revoked_at = '2026-12-13';
    if (name === 'revoke_family_membership') { state.memberships[0].status = 'revoked'; state.permissions.forEach(p => p.revoked_at = '2026-12-13'); }
    return { data: { success: true }, error: null };
  });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => { cleanup(); client.clear(); });
function panel() { return render(<QueryClientProvider client={client}><FamilyPermissionsPanel ownerUserId="owner-test" /></QueryClientProvider>); }
describe('Nana — nouveaux raccordements actifs, comptes fictifs', () => {
  it('active les appels après validation du lot 02 et recharge uniquement après confirmation', async () => {
    expect(FAMILY_LOT02_ENABLED).toBe(true);
    const rpc = vi.fn().mockResolvedValue({ data: { success: true }, error: null });
    const invalidate = vi.fn();
    const api = createFamilyAuthorizationApi({ rpc }, invalidate);
    await api.approve('member-test');
    expect(rpc).toHaveBeenCalledWith('activate_family_membership', { _membership_id: 'member-test' });
    expect(invalidate).toHaveBeenCalledTimes(1);
  });
  it('ne confirme pas une décision refusée par le serveur', async () => {
    const invalidate = vi.fn();
    const api = createFamilyAuthorizationApi({ rpc: vi.fn().mockResolvedValue({ data: { success: false }, error: null }) }, invalidate);
    await expect(api.revokeMember('member-test')).rejects.toThrow('confirmée');
    expect(invalidate).not.toHaveBeenCalled();
  });
  it('valide puis accorde et révoque explicitement sans droits créés à la validation', async () => {
    panel();
    fireEvent.click(await screen.findByRole('button', { name: 'Valider ce membre' }));
    await waitFor(() => expect(state.memberships[0].status).toBe('active'));
    expect(state.permissions).toEqual([]);
    await screen.findByRole('option', { name: 'proche@example.invalid' });
    fireEvent.change(screen.getByLabelText('Membre'), { target: { value: 'guest-member' } });
    fireEvent.change(screen.getByLabelText('Profil'), { target: { value: 'child-test' } });
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: 'sante' } });
    fireEvent.change(screen.getByLabelText('Opération'), { target: { value: 'read' } });
    fireEvent.click(screen.getByRole('button', { name: 'Accorder cette autorisation' }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith('grant_family_permission', { _membership_id: 'guest-member', _profile_id: 'child-test', _category: 'sante', _operation: 'read' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Révoquer cette autorisation' }));
    await waitFor(() => expect(state.permissions[0].revoked_at).not.toBeNull());
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Révoquer cette autorisation' })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Révoquer ce membre' }));
    await waitFor(() => expect(state.memberships[0].status).toBe('revoked'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Accorder cette autorisation' })).toBeDisabled());
  });
  it('ne valide pas un compte sans invitation liée vérifiable', async () => {
    state.invitations[0].accepted_by = 'another-test';
    panel();
    expect(await screen.findByRole('button', { name: 'Valider ce membre' })).toBeDisabled();
    expect(mocks.rpc).not.toHaveBeenCalledWith('activate_family_membership', expect.anything());
  });
  it('rafraîchit les invitations du même compte après une décision', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    panel(); fireEvent.click(await screen.findByRole('button', { name: 'Valider ce membre' }));
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['family-invitations', 'owner-test'] }));
  });
});
