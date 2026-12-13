/** Préparé uniquement : à brancher après autorisation et application du LOT02. */
import { useEffect, useState } from 'react';
import type { createFamilyAuthorizationApi, FamilyManagement, FamilyCategory, FamilyOperation } from '../../lib/familyAuthorization';
type Api = ReturnType<typeof createFamilyAuthorizationApi>;
const categories: { value: FamilyCategory; label: string }[] = [
  { value: 'agenda', label: 'Agenda' }, { value: 'sante', label: 'Santé' },
  { value: 'documents', label: 'Documents' }, { value: 'routines', label: 'Routines' },
  { value: 'observations', label: 'Observations' }, { value: 'evolution', label: 'Évolution' },
  { value: 'informations_personnelles', label: 'Informations personnelles' },
];
export function FamilyPermissionsPanel({ api, householdId, ownerUserId }: { api: Api; householdId: string; ownerUserId: string }) {
  const [data, setData] = useState<FamilyManagement | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [member, setMember] = useState('');
  const [profile, setProfile] = useState('');
  const [category, setCategory] = useState<FamilyCategory | ''>('');
  const [operation, setOperation] = useState<FamilyOperation | ''>('');
  useEffect(() => {
    let active = true;
    void api.management(householdId).then(result => { if (active) setData(result); }).catch(() => {
      if (active) setMessage('Seul le propriétaire peut gérer les partages de ce foyer.');
    });
    return () => { active = false; };
  }, [api, householdId]);
  async function decide(action: () => Promise<unknown>) {
    setBusy(true); setMessage('');
    try {
      await action();
      setData(await api.management(householdId));
      setMessage('Ta décision a été enregistrée.');
    } catch { setMessage('La décision n’a pas été enregistrée. Aucun succès n’est confirmé.'); }
    finally { setBusy(false); }
  }
  const guests = data?.memberships.filter(m => m.user_id !== ownerUserId) ?? [];
  return <section className="space-y-5 rounded-2xl border border-border bg-card p-5" aria-label="Autorisations familiales">
    <h2 className="text-lg font-semibold">Ce que tu choisis de partager</h2>
    <p className="text-sm text-muted-foreground">Accepter une invitation ne donne aucun accès. Tu valides chaque membre, puis tu choisis ses autorisations.</p>
    <p role="status" className="text-sm">{message}</p>
    {!data && !message && <p>Chargement des demandes…</p>}
    {guests.map((m, index) => <div key={m.id} className="flex flex-wrap items-center gap-3">
      <span>Membre {index + 1} — {m.status === 'pending_review' ? 'À valider' : m.status === 'active' ? 'Validé' : 'Révoqué'}</span>
      {m.status === 'pending_review' && <button type="button" disabled={busy} onClick={() => void decide(() => api.approve(m.id))} className="rounded-full bg-primary px-4 py-2 text-primary-foreground">Valider ce membre</button>}
      {m.status !== 'revoked' && <button type="button" disabled={busy} onClick={() => void decide(() => api.revokeMember(m.id))} className="rounded-full border border-border px-4 py-2">Révoquer ce membre</button>}
    </div>)}
    {data && <form className="grid gap-3" onSubmit={event => {
      event.preventDefault();
      if (!member || !profile || !category || !operation) return;
      void decide(() => api.grant(member, profile === '*' ? null : profile, category, operation));
    }}>
      <label>Membre<select className="ml-2 rounded-lg border border-border bg-background p-2" required value={member} onChange={e => setMember(e.target.value)}>
        <option value="">Choisir un membre validé</option>
        {guests.map((m, index) => m.status === 'active' ? <option key={m.id} value={m.id}>Membre {index + 1}</option> : null)}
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
      <button type="submit" disabled={busy || !member || !profile || !category || !operation} className="rounded-full bg-primary px-4 py-2 text-primary-foreground">Accorder cette autorisation</button>
    </form>}
    {data?.permissions.filter(p => p.revoked_at === null).map(p => <div key={p.id} className="flex flex-wrap items-center gap-3 text-sm">
      <span>{categories.find(c => c.value === p.category)?.label} — {p.operation} — {p.profile_id === null ? 'Tout le foyer' : data.profiles.find(x => x.id === p.profile_id)?.first_name ?? 'Profil'}</span>
      <button type="button" disabled={busy} onClick={() => void decide(() => api.revokePermission(p.id))} className="rounded-full border border-border px-3 py-2">Révoquer cette autorisation</button>
    </div>)}
  </section>;
}
