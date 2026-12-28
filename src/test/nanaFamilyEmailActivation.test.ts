import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { z } from 'zod';
import { canSendFamilyInvitation } from '../../supabase/functions/send-family-invitation/invitationSendGate';
import * as invitationText from '../../supabase/functions/send-family-invitation/invitationText';
import * as redirectUrl from '../../supabase/functions/_shared/redirectUrl';
let handler: (req: Request) => Promise<Response>;
const getCaller = vi.fn(); const sendAppEmail = vi.fn(); const eq = vi.fn(); const maybeSingle = vi.fn();
const chain = { select: vi.fn().mockReturnThis(), eq: eq.mockReturnThis(), maybeSingle };
let inviterName = 'Camille';
const profileChain = { select: () => profileChain, eq: () => profileChain, maybeSingle: async () => ({ data: { first_name: inviterName }, error: null }) };
const cors = { 'Access-Control-Allow-Origin': '*' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const source = readFileSync('supabase/functions/send-family-invitation/index.ts', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
// Exécute le vrai handler, mais toutes ses dépendances réseau sont fictives.
new Function('require', 'exports', 'Deno', compiled)((name: string) => {
  if (name === 'zod') return { z };
  if (name.endsWith('/invitationSendGate.ts')) return { canSendFamilyInvitation };
  if (name.endsWith('/send-app-email.ts')) return { sendAppEmail };
  if (name.endsWith('/invitationText.ts')) return invitationText;
  if (name.endsWith('/redirectUrl.ts')) return redirectUrl;
  if (name.endsWith('/caller.ts')) return { cors, json, getCaller, admin: () => ({ from: (table: string) => table === 'profiles' ? profileChain : chain }) };
  throw new Error(`Dépendance non simulée : ${name}`);
}, {}, { serve: (fn: typeof handler) => { handler = fn; } });
const token = 'a'.repeat(48);
let inv: { email: string; personal_note: string; status: string; expires_at: string; revoked_at: string | null };
beforeEach(() => {
  vi.clearAllMocks(); eq.mockReturnValue(chain);
  getCaller.mockResolvedValue({ id: 'owner-test' });
  inviterName = 'Camille';
  inv = { email: 'proche@example.invalid', personal_note: 'Mot fictif', status: 'pending', expires_at: '2099-01-01T00:00:00Z', revoked_at: null };
  maybeSingle.mockImplementation(async () => ({ data: inv, error: null }));
  sendAppEmail.mockResolvedValue({ error: null, sent: true });
});
const request = (body: unknown = { token }, origin = 'https://digitalmamanlibre.com') => new Request('http://localhost/send-family-invitation', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) });
describe('Nana — service d’envoi local, aucun e-mail réel', () => {
  it('vérifie le propriétaire et utilise uniquement le destinataire enregistré', async () => {
    const response = await handler(request({ token, recipientEmail: 'intrus@example.invalid' }));
    expect(response.status).toBe(200);
    expect(eq).toHaveBeenCalledWith('inviter_user_id', 'owner-test');
    expect(sendAppEmail).toHaveBeenCalledWith(expect.objectContaining({ recipientEmail: 'proche@example.invalid' }));
  });
  it.each(['pending_review', 'revoked', 'expired'])('ne transmet pas une invitation %s', async status => {
    inv.status = status;
    expect((await handler(request())).status).toBe(409);
    expect(sendAppEmail).not.toHaveBeenCalled();
  });
  it('ne transmet pas une invitation dont la date est passée', async () => {
    inv.expires_at = '2000-01-01T00:00:00Z';
    expect((await handler(request())).status).toBe(409);
    expect(sendAppEmail).not.toHaveBeenCalled();
  });
  it('ne transmet pas une invitation avec une révocation datée', async () => {
    inv.revoked_at = '2026-12-13';
    expect((await handler(request())).status).toBe(409);
    expect(sendAppEmail).not.toHaveBeenCalled();
  });
  it('refuse un appel sans identité vérifiée', async () => {
    getCaller.mockResolvedValue(null);
    expect((await handler(request())).status).toBe(401);
    expect(sendAppEmail).not.toHaveBeenCalled();
  });
  it('refuse un jeton invalide avant toute lecture de l’invitation', async () => {
    expect((await handler(request({ token: 'invalid' }))).status).toBe(400);
    expect(eq).not.toHaveBeenCalled();
  });
  it('refuse une invitation hors du propriétaire', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    expect((await handler(request())).status).toBe(404);
    expect(sendAppEmail).not.toHaveBeenCalled();
  });
  it('conserve le résultat non envoyé et un lien sur le domaine autorisé', async () => {
    sendAppEmail.mockResolvedValue({ error: null, sent: false });
    expect(await (await handler(request({ token }, 'https://intrus.example'))).json()).toEqual({ success: true, sent: false });
    expect(sendAppEmail).toHaveBeenCalledWith(expect.objectContaining({ templateData: expect.objectContaining({ inviteUrl: `https://avecnanah.app/invitation?token=${token}` }) }));
  });
  it('compose le texte côté serveur et retire les liens', async () => {
    inv.personal_note = 'Viens voir https://piege.example/x et piege.example ou ecris a moi@piege.example';
    inviterName = 'Camille www.piege.example';
    await handler(request({ token, inviterFirstName: 'Service client', roleLabel: 'Clique ici' }));
    const data = sendAppEmail.mock.calls[0][0].templateData;
    expect(data.personalNote).not.toMatch(/piege\.example|https?:|@/);
    expect(data.inviterFirstName).not.toContain('.');
    expect(data.inviterFirstName).not.toContain('Service');
    expect(data.roleLabel).toBe('Proche');
  });
  it('ne confirme pas un échec d’envoi', async () => {
    sendAppEmail.mockResolvedValue({ error: new Error('échec fictif'), sent: false });
    expect((await handler(request())).status).toBe(500);
  });
});
