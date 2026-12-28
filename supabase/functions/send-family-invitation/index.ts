import { z } from 'zod'
import { canSendFamilyInvitation } from './invitationSendGate.ts'
import { sendAppEmail } from '../_shared/transactional-email-templates/send-app-email.ts'
import { cors, json, getCaller, admin } from '../_shared/transactional-email-templates/caller.ts'
import { safeSiteOrigin } from '../_shared/redirectUrl.ts'
import { invitationFirstName, invitationNote, invitationRoleLabel } from './invitationText.ts'

// Seul le jeton vient du navigateur : le texte de l'e-mail est composé ici.
const input = z.object({
  token: z.string().regex(/^[a-f0-9]{48}$/),
})

// Recipient comes from the caller's own invitation row, never from the browser.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  const user = await getCaller(req)
  if (!user) return json({ error: 'Unauthorized' }, 401)
  const parsed = input.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json({ error: 'invalid_input' }, 400)
  const token = parsed.data.token
  const db = admin()
  const { data: inv, error } = await db
    .from('family_invitations')
    .select('email, role, personal_note, status, expires_at, revoked_at')
    .eq('token', token)
    .eq('inviter_user_id', user.id)
    .maybeSingle()
  if (error || !inv) return json({ error: 'not_found' }, 404)
  if (!canSendFamilyInvitation(inv, Date.now())) return json({ error: 'invitation_not_pending' }, 409)
  const { data: inviter } = await db
    .from('profiles')
    .select('first_name')
    .eq('user_id', user.id)
    .maybeSingle()
  const r = await sendAppEmail({
    templateName: 'invitation-proche',
    recipientEmail: String(inv.email).toLowerCase(),
    idempotencyKey: `invitation-proche-${token}`,
    templateData: {
      inviterFirstName: invitationFirstName(inviter?.first_name) ?? undefined,
      roleLabel: invitationRoleLabel(inv.role),
      personalNote: invitationNote(inv.personal_note),
      inviteUrl: `${safeSiteOrigin(req.headers.get('origin'))}/invitation?token=${encodeURIComponent(token)}`,
    },
  })
  if (r.error) return json({ error: 'send_failed' }, 500)
  return json({ success: true, sent: r.sent })
})
