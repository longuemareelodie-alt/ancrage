/** Gestion propriétaire via les RPC du lot 02 ; aucun droit automatique. */
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { FAMILY_LOT02_ENABLED, createFamilyAuthorizationApi, familyMemberInvitationEmail, type RpcTransport } from '@/lib/familyAuthorization';
import type { FamilyManagement, FamilyCategory, FamilyOperation } from '../../lib/familyAuthorization';
type Api = ReturnType<typeof createFamilyAuthorizationApi>;
const categories: { value: FamilyCategory; label: string }[] = [
  { value: 'agenda', label: 'Agenda' }, { value: 'sante', label: 'Santé' },
  { value: 'documents', label: 'Documents' }, { value: 'routines', label: 'Routines' },
  { value: 'observations', label: 'Observations' }, { value: 'evolution', label: 'Évolution' },
  { value: 'informations_personnelles', label: 'Informations personnelles' },
];
const operationLabels: Record<FamilyOperation, string> = { read: 'Consulter', create: 'Créer', update: 'Modifier', delete: 'Supprimer' };
function FamilyPermissionsEditor({ api, householdId, ownerUserId }: { api: Api; householdId: string; ownerUserId: string }) {
  const { data, error, refetch } = useQuery<FamilyManagement>({
    queryKey: ['family-management', ownerUserId, householdId],
    queryFn: () => api.management(householdId),
    enabled: FAMILY_LOT02_ENABLED,
  });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [member, setMember] = useState('');
  const [profile, setProfile] = useState('');
  const [category, setCategory] = useState<FamilyCategory | ''>('');
  const [operation, setOperation] = useState<FamilyOperation | ''>('');
  async function decide(action: () => Promise<unknown>) {
    if (!FAMILY_LOT02_ENABLED) return;
    setBusy(true); setMessage('');
    try {
      await action();
      await refetch();
      setMessage('Ta décision a été enregistrée.');
    } catch { setMessage('La décision n’a pas été enregistrée. Aucun succès n’est confirmé.'); }
    finally { setBusy(false); }
  }
  const guests = data?.memberships.filter(m => m.user_id !== ownerUserId) ?? [];
  const selectedMemberIsActive = guests.some(m => m.id === member && m.status === 'active' && familyMemberInvitationEmail(m, data?.invitations ?? []));
  return <section className="space-y-5 rounded-2xl border border-border bg-card p-5" aria-label="Autorisations familiales">
    <h2 className="text-lg font-semibold">Ce que tu choisis de partager</h2>
    <p className="text-sm text-muted-foreground">Accepter une invitation ne donne aucun accès. Tu valides chaque membre, puis tu choisis ses autorisations.</p>
    <p role="status" className="text-sm">{message}</p>
    {error && <p>Les autorisations n’ont pas pu être chargées.</p>}
    {!data && !message && !error && <p>Chargement des demandes…</p>}
    {data && !error && guests.length === 0 && <p>Aucune demande de proche pour le moment.</p>}
    {guests.map(m => <div key={m.id} className="flex flex-wrap items-center gap-3">
      <span>{familyMemberInvitationEmail(m, data?.invitations ?? []) ?? 'Identité à reconfirmer'} — {m.status === 'pending_review' ? 'À valider' : m.status === 'active' ? 'Validé' : 'Révoqué'}</span>
      {m.status === 'pending_review' && <button type="button" disabled={busy || !familyMemberInvitationEmail(m, data?.invitations ?? [])} onClick={() => void decide(() => api.approve(m.id))} className="rounded-full bg-primary px-4 py-2 text-primary-foreground">Valider ce membre</button>}
      {m.status !== 'revoked' && <button type="button" disabled={busy} onClick={() => void decide(() => api.revokeMember(m.id))} className="rounded-full border border-border px-4 py-2">Révoquer ce membre</button>}
    </div>)}
    {data && <form className="grid gap-3" onSubmit={event => {
      event.preventDefault();
      if (!selectedMemberIsActive || !profile || !category || !operation) return;
      void decide(() => api.grant(member, profile === '*' ? null : profile, category, operation));
    }}>
      <label>Membre<select className="ml-2 rounded-lg border border-border bg-background p-2" required value={member} onChange={e => setMember(e.target.value)}>
        <option value="">Choisir un membre validé</option>
        {data && !error && guests.length === 0 && <p>Aucune demande de proche pour le moment.</p>}
    {guests.map(m => m.status === 'active' && familyMemberInvitationEmail(m, data.invitations) ? <option key={m.id} value={m.id}>{familyMemberInvitationEmail(m, data?.invitations ?? []) ?? 'Identité à reconfirmer'}</option> : null)}
      </select></label>
      <label>Profil<select className="ml-2 rounded-lg border border-border bg-background p-2" required value={profile} onChange={e => setProfile(e.target.value)}>
        <option value="">Choisir le périmètre</option><option value="*">Tous les profils de ce foyer</option>
        {data.profiles.map(p => <option key={p.id} value={p.id}>{p.first_name}</option>)}
      </select></label>
      <label>Catégorie<select className="ml-2 rounded-lg border border-border bg-background p-2" required value={category} onChange={e => setCategory(e.target.value as FamilyCategory)}>
        <option value="">Choisir une catégorie</option>{categories.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
      </select></label>
      <label>Opération<select className="ml-2 rounded-lg border border-border bg-background p-2" required value={operation} onChange={e => setOperation(e.target.value as FamilyOperation)}>
        <option value="">Choisir une opération</option><option value="read">Consulter</option><option value="create">Créer</option><option value="update">Modifier</option><option value="delete">Supprimer</option>
      </select></label>
      <p className="text-sm text-muted-foreground">Pour créer, modifier ou supprimer, accorde d’abord la consultation sur le même périmètre.</p>
      <button type="submit" disabled={busy || !selectedMemberIsActive || !profile || !category || !operation} className="rounded-full bg-primary px-4 py-2 text-primary-foreground">Accorder cette autorisation</button>
    </form>}
    {data?.permissions.filter(p => p.revoked_at === null).map(p => <div key={p.id} className="flex flex-wrap items-center gap-3 text-sm">
      <span>{familyMemberInvitationEmail(guests.find(m => m.id === p.membership_id) ?? { id: '', household_id: '', user_id: '', role: '', status: 'revoked' }, data.invitations) ?? 'Identité à reconfirmer'} — {categories.find(c => c.value === p.category)?.label} — {operationLabels[p.operation]} — {p.profile_id === null ? 'Tout le foyer' : data.profiles.find(x => x.id === p.profile_id)?.first_name ?? 'Profil'}</span>
      <button type="button" disabled={busy} onClick={() => void decide(() => api.revokePermission(p.id))} className="rounded-full border border-border px-3 py-2">Révoquer cette autorisation</button>
    </div>)}
  </section>;
}

function EnabledFamilyPermissionsPanel({ ownerUserId }: { ownerUserId: string }) {
  const queryClient = useQueryClient();
  const api = useMemo(() => createFamilyAuthorizationApi(supabase as unknown as RpcTransport, async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['family-management', ownerUserId] }),
      queryClient.invalidateQueries({ queryKey: ['family-invitations', ownerUserId] }),
    ]);
  }), [queryClient, ownerUserId]);
  const { data: household, isPending, error } = useQuery({
    queryKey: ['family-household', ownerUserId],
    enabled: FAMILY_LOT02_ENABLED && !!ownerUserId,
    queryFn: async () => {
      const { data, error } = await supabase.from('family_households').select('id').eq('owner_user_id', ownerUserId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (isPending) return <p>Chargement du foyer…</p>;
  if (error) return <p>Le foyer n’a pas pu être chargé.</p>;
  if (!household) return <p>Les autorisations seront disponibles après ta première invitation.</p>;
  return <FamilyPermissionsEditor key={household.id} api={api} householdId={household.id} ownerUserId={ownerUserId} />;
}

export function FamilyPermissionsPanel({ ownerUserId }: { ownerUserId: string }) {
  if (!FAMILY_LOT02_ENABLED) return <section aria-label="Autorisations familiales" aria-disabled="true" className="rounded-xl bg-card p-5 shadow-sm">
    <h2 className="text-sm font-medium">Autorisations familiales</h2>
    <p className="mt-2 text-sm text-muted-foreground">La gestion des autorisations n’est pas encore activée. Aucune nouvelle autorisation ne peut être accordée ici.</p>
  </section>;
  return <EnabledFamilyPermissionsPanel ownerUserId={ownerUserId} />;
}
