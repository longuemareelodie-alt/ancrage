import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { StrictMode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const QueryWrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn(), from: vi.fn(), toast: vi.fn(), info: vi.fn(), user: { id: 'guest', email_confirmed_at: '2026-12-13' } as { id: string; email_confirmed_at: string | null } | null }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc, from: mocks.from, functions: { invoke: mocks.invoke } } }));
vi.mock('@/lib/familyAuthorization', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/familyAuthorization')>(), FAMILY_LOT02_ENABLED: false }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('sonner', () => ({ toast: { info: mocks.info } }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }), Trans: ({ children }: { children: React.ReactNode }) => children }));
import { acceptStoredFamilyInvitation, forgetPendingInvitation, getPendingInvitation, rememberPendingInvitation, revokeInvitation, sendInvitation } from '@/lib/familyInvitations';
import { useAcceptPendingInvitation } from '@/hooks/useAcceptPendingInvitation';
import { FamilyPermissionsPanel } from '@/components/profil/FamilyPermissionsPanel';
import InviterProche from '@/components/profil/InviterProche';
import Invitation from '@/pages/Invitation';
import Auth from '@/pages/Auth';
const pending = { id: 'inv', email: 'alice@example.invalid', role: 'proche', personal_note: null, status: 'pending_review', expires_at: '2099-01-01', created_at: '2026-12-13' };
beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear(); forgetPendingInvitation();
  mocks.user = { id: 'guest', email_confirmed_at: '2026-12-13' };
  mocks.rpc.mockResolvedValue({ data: { accepted: false, reason: 'email_mismatch' }, error: null });
  mocks.invoke.mockResolvedValue({ data: { success: true, sent: true }, error: null });
  const chain = { select: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockResolvedValue({ data: [pending], error: null }) };
  mocks.from.mockReturnValue(chain);
});
afterEach(() => { cleanup(); forgetPendingInvitation(); });
describe('Nana — raccordements sans serveur réel', () => {
  it('le panneau désactivé ne charge aucun foyer ni aucune RPC', () => {
    render(<FamilyPermissionsPanel ownerUserId="guest" />);
    expect(screen.getByRole('region', { name: 'Autorisations familiales' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled(); expect(mocks.from).not.toHaveBeenCalled();
  });
  it('un nouveau jeton est traité dans la même session, une seule fois', async () => {
    renderHook(() => useAcceptPendingInvitation());
    act(() => rememberPendingInvitation('first'));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith('accept_family_invitation', { _token: 'first' }));
    act(() => rememberPendingInvitation('second'));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith('accept_family_invitation', { _token: 'second' }));
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });
  it('la confirmation d’adresse permet une nouvelle vérification', async () => {
    mocks.user = { id: 'guest', email_confirmed_at: null };
    mocks.rpc.mockResolvedValue({ data: { accepted: false, reason: 'email_not_confirmed' }, error: null });
    rememberPendingInvitation('token');
    const { rerender } = renderHook(() => useAcceptPendingInvitation());
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(1));
    mocks.user = { id: 'guest', email_confirmed_at: '2026-12-13' }; rerender();
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(2));
  });
  it('une réponse tardive ne supprime pas le nouveau jeton', async () => {
    let finish!: (value: unknown) => void;
    mocks.rpc.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    rememberPendingInvitation('old'); const work = acceptStoredFamilyInvitation();
    rememberPendingInvitation('new'); finish({ data: { accepted: true, reason: 'ok' }, error: null });
    await work; expect(getPendingInvitation()).toBe('new');
  });
  it('ne fait pas de double acceptation sous StrictMode et conserve le message', async () => {
    mocks.rpc.mockResolvedValue({ data: { accepted: true, reason: 'awaiting_review', membership_status: 'pending_review' }, error: null });
    rememberPendingInvitation('token');
    renderHook(() => useAcceptPendingInvitation(), { wrapper: StrictMode });
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.info).toHaveBeenCalledWith('Ton invitation a été prise en compte. Elle ne donne aucun accès automatique.'));
  });
  it.each([true, false])('respecte success=true / sent=%s', async sent => {
    mocks.rpc.mockResolvedValue({ data: { token: 'tok', role: 'proche' }, error: null });
    mocks.invoke.mockResolvedValue({ data: { success: true, sent }, error: null });
    expect((await sendInvitation({ email: 'alice@example.invalid', role: 'proche' })).sent).toBe(sent);
  });
  it('une réponse d’envoi incomplète ne devient pas un succès et conserve le lien', async () => {
    mocks.rpc.mockResolvedValue({ data: { token: 'tok', role: 'proche' }, error: null });
    mocks.invoke.mockResolvedValue({ data: { success: true }, error: null });
    await expect(sendInvitation({ email: 'alice@example.invalid', role: 'proche' })).rejects.toMatchObject({ code: 'email_failed', url: expect.stringContaining('/invitation?token=tok') });
  });
  it('une révocation non confirmée n’annonce pas de succès', async () => {
    mocks.rpc.mockResolvedValue({ data: { success: false }, error: null });
    await expect(revokeInvitation('inv')).rejects.toMatchObject({ code: 'revoke_failed' });
  });
  it('pending_review reste révocable par la RPC historique', async () => {
    render(<InviterProche />, { wrapper: QueryWrapper });
    const cancel = await screen.findByRole('button', { name: "Annuler l'invitation" });
    mocks.rpc.mockResolvedValue({ data: { success: true }, error: null });
    fireEvent.click(cancel);
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith('revoke_family_invitation', { _id: 'inv' }));
  });
  it('un e-mail non envoyé garde le lien sans annoncer un envoi', async () => {
    mocks.rpc.mockResolvedValue({ data: { token: 'tok', role: 'proche' }, error: null });
    mocks.invoke.mockResolvedValue({ data: { success: true, sent: false }, error: null });
    render(<InviterProche />, { wrapper: QueryWrapper });
    fireEvent.click(screen.getByRole('button', { name: /^Inviter$/ }));
    fireEvent.change(screen.getByPlaceholderText('prenom@exemple.com'), { target: { value: 'alice@example.invalid' } });
    fireEvent.click(screen.getByRole('button', { name: /Proche.*Tante/ }));
    fireEvent.click(screen.getByRole('button', { name: "Envoyer l'invitation" }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Invitation enregistrée, e-mail non envoyé' })));
    expect(screen.getByRole('button', { name: /^Copier$/ })).toBeInTheDocument();
  });
  it('l’aperçu public minimal ne fabrique pas de rôle', async () => {
    mocks.rpc.mockResolvedValue({ data: { found: true, status: 'pending' }, error: null });
    render(<MemoryRouter initialEntries={['/invitation?token=public']}><Invitation /></MemoryRouter>);
    await screen.findByText('Connecte-toi avec l’adresse qui a reçu cette invitation pour la vérifier.');
    expect(screen.queryByText(/En tant que/)).not.toBeInTheDocument();
  });
  it('une invitation prise en compte n’annonce pas un accès acquis', async () => {
    mocks.rpc.mockResolvedValue({ data: { found: true, status: 'pending_review' }, error: null });
    render(<MemoryRouter initialEntries={['/invitation?token=public']}><Invitation /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'Ton invitation a été prise en compte' });
  });
  it('la connexion accepte un aperçu minimal sans préremplir une adresse inventée', async () => {
    mocks.user = null; mocks.rpc.mockResolvedValue({ data: { found: true, status: 'pending' }, error: null });
    render(<MemoryRouter initialEntries={['/auth?invitation=public']}><Auth /></MemoryRouter>);
    await screen.findByText('Tu as reçu une invitation personnelle. Connecte-toi avec l’adresse confirmée qui l’a reçue pour la vérifier. Aucun accès n’est accordé automatiquement.');
    expect(screen.getByPlaceholderText('auth.email_placeholder')).toHaveValue('');
  });
});
