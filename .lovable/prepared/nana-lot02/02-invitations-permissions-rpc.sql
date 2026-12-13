-- NANA — LOT 02 PRÉPARÉ SUR LOT 01 V3, NON EXÉCUTÉ.
-- Aucun changement de politique RLS ; aucune permission automatique.
-- Les invitations acceptées deviennent pending_review avec trace de transition.
-- Invitation, acceptation, révocation et administration des droits par RPC seulement.
-- Aucun droit de données n'est créé par défaut à l'acceptation.

BEGIN;
SET LOCAL search_path = pg_catalog, public;
DO $preflight$
DECLARE _t text;
BEGIN
  FOREACH _t IN ARRAY ARRAY['family_households','family_memberships','family_profile_households','family_permissions','family_permission_audit'] LOOP
    IF to_regclass('public.'||_t) IS NULL OR NOT EXISTS (
      SELECT 1 FROM pg_class WHERE oid=to_regclass('public.'||_t)
        AND relowner='postgres'::regrole AND relrowsecurity
        AND obj_description(oid,'pg_class') LIKE 'NANA_LOT01_V3:%'
    ) THEN RAISE EXCEPTION 'Prérequis lot 01 V3 absent : %', _t; END IF;
  END LOOP;
  IF NOT has_table_privilege('postgres','auth.users','SELECT')
    OR NOT has_function_privilege('postgres','extensions.gen_random_bytes(integer)','EXECUTE')
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='postgres' AND (rolsuper OR rolbypassrls))
  THEN RAISE EXCEPTION 'Privilèges du propriétaire insuffisants'; END IF;
END;
$preflight$;

-- Verrou de foyer commun à toutes les décisions du propriétaire.
CREATE FUNCTION public.require_family_owner_locked(_household_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  PERFORM 1 FROM public.family_households
    WHERE id=_household_id AND owner_user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Foyer introuvable'; END IF;
END;
$$;

-- La validation conserve les libellés sociaux historiques dans role ; member_role est technique.
CREATE OR REPLACE FUNCTION public.validate_family_invitation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.email := lower(trim(NEW.email));
  IF NEW.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Adresse e-mail invalide';
  END IF;
  IF NEW.role NOT IN ('maman','papa','grand_parent','professionnel','autre_parent','proche','autre') THEN
    RAISE EXCEPTION 'Rôle invalide: %', NEW.role;
  END IF;
  IF NEW.status NOT IN ('pending','pending_review','accepted','revoked','expired') THEN
    RAISE EXCEPTION 'Statut invalide: %', NEW.status;
  END IF;
  IF NEW.member_role IS NOT NULL AND NEW.member_role NOT IN (
    'admin_familial','parent_responsable','coparent_invite','membre_adulte','enfant'
  ) THEN
    RAISE EXCEPTION 'Rôle de membre invalide: %', NEW.member_role;
  END IF;
  IF NEW.personal_note IS NOT NULL AND length(NEW.personal_note) > 500 THEN
    RAISE EXCEPTION 'Le petit mot est trop long';
  END IF;
  IF NEW.household_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.family_households h
    WHERE h.id = NEW.household_id AND h.owner_user_id = NEW.inviter_user_id
  ) THEN
    RAISE EXCEPTION 'Foyer et invitant incohérents';
  END IF;
  IF TG_OP='INSERT' AND NEW.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Une invitation commence en attente';
  END IF;
  IF TG_OP='UPDATE' THEN
    IF NEW.token IS DISTINCT FROM OLD.token OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.inviter_user_id IS DISTINCT FROM OLD.inviter_user_id
      OR NEW.household_id IS DISTINCT FROM OLD.household_id THEN
      RAISE EXCEPTION 'Identité de l’invitation immuable';
    END IF;
    IF (OLD.status='revoked' AND NEW.status IS DISTINCT FROM 'revoked')
      OR (OLD.status='expired' AND NEW.status NOT IN ('expired','revoked')) THEN
      RAISE EXCEPTION 'Invitation terminale non réactivable';
    END IF;
    IF NEW.status='accepted' AND OLD.status IS DISTINCT FROM 'accepted' THEN
      RAISE EXCEPTION 'Ancienne acceptation globale désactivée';
    END IF;
    IF OLD.accepted_by IS NOT NULL AND (NEW.accepted_by IS DISTINCT FROM OLD.accepted_by
      OR NEW.accepted_at IS DISTINCT FROM OLD.accepted_at) THEN
      RAISE EXCEPTION 'Historique d’acceptation immuable';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_family_invitation(_email text, _role text, _note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  _user_id uuid := auth.uid(); _clean_email text := lower(trim(coalesce(_email,'')));
  _own_email text; _recent integer; _token text := encode(extensions.gen_random_bytes(24),'hex');
  _id uuid; _expires timestamptz; _household_id uuid; _member_role text; _old record;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT lower(u.email) INTO _own_email FROM auth.users u WHERE u.id=_user_id;
  IF _own_email=_clean_email THEN RAISE EXCEPTION 'self_invite'; END IF;
  -- Quota historique inchangé, sérialisé avant la création du foyer.
  PERFORM pg_advisory_xact_lock(hashtext(_user_id::text));
  INSERT INTO public.family_households(owner_user_id) VALUES (_user_id)
    ON CONFLICT (owner_user_id) DO NOTHING;
  SELECT id INTO _household_id FROM public.family_households WHERE owner_user_id=_user_id FOR UPDATE;
  INSERT INTO public.family_memberships(household_id,user_id,role,status)
    VALUES (_household_id,_user_id,'admin_familial','active') ON CONFLICT (household_id,user_id) DO NOTHING;
  SELECT count(*) INTO _recent FROM public.family_invitations
    WHERE inviter_user_id=_user_id AND created_at>clock_timestamp()-interval '24 hours';
  IF _recent>=20 THEN RAISE EXCEPTION 'rate_limited'; END IF;
  _member_role:=CASE WHEN _role IN ('maman','papa','autre_parent') THEN 'coparent_invite' ELSE 'membre_adulte' END;
  FOR _old IN SELECT * FROM public.family_invitations
    WHERE inviter_user_id=_user_id AND lower(email)=_clean_email AND status='pending' FOR UPDATE LOOP
    UPDATE public.family_invitations SET status='revoked',revoked_at=clock_timestamp(),revoked_by=_user_id WHERE id=_old.id;
    INSERT INTO public.family_permission_audit(household_id,invitation_id,actor_user_id,event_type,metadata)
      VALUES (_household_id,_old.id,_user_id,'invitation_superseded',jsonb_build_object('previous_status',_old.status));
  END LOOP;
  INSERT INTO public.family_invitations(inviter_user_id,email,role,personal_note,token,household_id,member_role)
    VALUES (_user_id,_clean_email,_role,nullif(trim(coalesce(_note,'')),''),_token,_household_id,_member_role)
    RETURNING id,expires_at INTO _id,_expires;
  INSERT INTO public.family_permission_audit(household_id,invitation_id,actor_user_id,event_type,metadata)
    VALUES (_household_id,_id,_user_id,'invitation_created',jsonb_build_object('role',_member_role));
  RETURN jsonb_build_object('id',_id,'email',_clean_email,'role',_role,'token',_token,'expires_at',_expires);
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_family_invitation(_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  _user_id uuid:=auth.uid(); _my_email text; _inv public.family_invitations;
  _m public.family_memberships; _membership_id uuid; _owner uuid; _now timestamptz;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT lower(u.email) INTO _my_email FROM auth.users u WHERE u.id=_user_id AND u.email_confirmed_at IS NOT NULL;
  IF _my_email IS NULL THEN RETURN jsonb_build_object('accepted',false,'reason','email_not_confirmed'); END IF;
  SELECT * INTO _inv FROM public.family_invitations WHERE token=_token;
  IF NOT FOUND OR _inv.household_id IS NULL THEN RETURN jsonb_build_object('accepted',false,'reason','not_found'); END IF;
  SELECT owner_user_id INTO _owner FROM public.family_households WHERE id=_inv.household_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('accepted',false,'reason','not_valid'); END IF;
  SELECT * INTO _inv FROM public.family_invitations WHERE token=_token FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('accepted',false,'reason','not_found'); END IF;
  IF _my_email IS DISTINCT FROM lower(_inv.email) THEN RETURN jsonb_build_object('accepted',false,'reason','email_mismatch'); END IF;
  IF _owner IS DISTINCT FROM _inv.inviter_user_id OR _owner=_user_id THEN RETURN jsonb_build_object('accepted',false,'reason','not_valid'); END IF;
  IF _inv.status='revoked' OR _inv.revoked_at IS NOT NULL THEN RETURN jsonb_build_object('accepted',false,'reason','revoked'); END IF;
  SELECT * INTO _m FROM public.family_memberships WHERE household_id=_inv.household_id AND user_id=_user_id FOR UPDATE;
  IF _inv.status='pending_review' AND _inv.accepted_by=_user_id THEN
    IF _m.id IS NULL OR _m.status='revoked' THEN RETURN jsonb_build_object('accepted',false,'reason','revoked'); END IF;
    RETURN jsonb_build_object('accepted',true,'reason','already_accepted','membership_id',_m.id,'membership_status',_m.status);
  END IF;
  _now:=clock_timestamp();
  IF _inv.status IS DISTINCT FROM 'pending' OR _inv.expires_at IS NULL OR _inv.expires_at<=_now THEN
    RETURN jsonb_build_object('accepted',false,'reason','not_valid');
  END IF;
  IF _m.id IS NOT NULL AND _m.status IN ('active','pending_review') THEN
    RETURN jsonb_build_object('accepted',false,'reason','membership_already_exists');
  END IF;
  IF _m.id IS NULL THEN
    INSERT INTO public.family_memberships(household_id,user_id,role,status,invitation_id)
      VALUES (_inv.household_id,_user_id,coalesce(_inv.member_role,'membre_adulte'),'pending_review',_inv.id)
      RETURNING id INTO _membership_id;
  ELSE
    -- Nouvelle invitation distincte : nouvelle demande tracée, jamais restauration de droits.
    INSERT INTO public.family_permission_audit(household_id,membership_id,invitation_id,actor_user_id,event_type,metadata)
      VALUES (_inv.household_id,_m.id,_inv.id,_user_id,'membership_new_request',jsonb_build_object('previous_invitation_id',_m.invitation_id,'previous_status',_m.status));
    UPDATE public.family_memberships SET status='pending_review',role=coalesce(_inv.member_role,'membre_adulte'),invitation_id=_inv.id,updated_at=_now
      WHERE id=_m.id RETURNING id INTO _membership_id;
  END IF;
  -- pending_review ne satisfait aucune des anciennes politiques accepted-only.
  UPDATE public.family_invitations SET status='pending_review',accepted_at=_now,accepted_by=_user_id WHERE id=_inv.id;
  INSERT INTO public.family_permission_audit(household_id,membership_id,invitation_id,actor_user_id,event_type,metadata)
    VALUES (_inv.household_id,_membership_id,_inv.id,_user_id,'invitation_accepted',jsonb_build_object('membership_status','pending_review','previous_status','pending'));
  -- Aucune insertion ou réactivation dans family_permissions.
  RETURN jsonb_build_object('accepted',true,'reason','awaiting_review','membership_id',_membership_id,'membership_status','pending_review');
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_family_invitation(_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE _inv public.family_invitations; _m public.family_memberships; _old record; _user uuid:=auth.uid(); _now timestamptz;
BEGIN
  SELECT * INTO _inv FROM public.family_invitations WHERE id=_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation introuvable'; END IF;
  PERFORM public.require_family_owner_locked(_inv.household_id);
  SELECT * INTO _inv FROM public.family_invitations WHERE id=_id FOR UPDATE;
  IF _inv.status='revoked' THEN RETURN jsonb_build_object('success',true,'id',_id,'already_revoked',true); END IF;
  SELECT m.* INTO _m FROM public.family_memberships m WHERE m.household_id=_inv.household_id
    AND (m.user_id=_inv.accepted_by OR EXISTS (SELECT 1 FROM public.family_invitations i
      WHERE i.id=m.invitation_id AND lower(i.email)=lower(_inv.email))) FOR UPDATE;
  IF _m.user_id=_user THEN RAISE EXCEPTION 'Le propriétaire ne peut pas être révoqué'; END IF;
  _now:=clock_timestamp();
  FOR _old IN SELECT * FROM public.family_invitations i WHERE i.household_id=_inv.household_id
    AND (i.id=_id OR lower(i.email)=lower(_inv.email) OR i.accepted_by=_m.user_id)
    AND i.status IN ('pending','pending_review','accepted','expired') FOR UPDATE LOOP
    UPDATE public.family_invitations SET status='revoked',revoked_at=_now,revoked_by=_user WHERE id=_old.id;
    INSERT INTO public.family_permission_audit(household_id,membership_id,invitation_id,actor_user_id,event_type,metadata)
      VALUES (_inv.household_id,_m.id,_old.id,_user,'invitation_revoked',jsonb_build_object('previous_status',_old.status));
  END LOOP;
  IF _m.id IS NOT NULL THEN
    UPDATE public.family_memberships SET status='revoked',revoked_at=_now,revoked_by=_user,updated_at=_now WHERE id=_m.id;
    UPDATE public.family_permissions SET revoked_at=_now,revoked_by=_user WHERE membership_id=_m.id AND revoked_at IS NULL;
    INSERT INTO public.family_permission_audit(household_id,membership_id,invitation_id,actor_user_id,event_type)
      VALUES (_inv.household_id,_m.id,_id,_user,'membership_revoked');
  END IF;
  RETURN jsonb_build_object('success',true,'id',_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_family_invitation_by_token(_token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE _inv public.family_invitations; _email text; _name text; _status text; _result jsonb;
BEGIN
  SELECT * INTO _inv FROM public.family_invitations WHERE token=_token;
  IF NOT FOUND THEN RETURN jsonb_build_object('found',false); END IF;
  _status:=CASE WHEN _inv.status='pending' AND _inv.expires_at<=clock_timestamp() THEN 'expired' ELSE _inv.status END;
  _result:=jsonb_build_object('found',true,'status',_status,'expires_at',_inv.expires_at);
  -- Aucun prénom, adresse ou petit mot dans une réponse anonyme.
  SELECT lower(u.email) INTO _email FROM auth.users u WHERE u.id=auth.uid() AND u.email_confirmed_at IS NOT NULL;
  IF _status='pending' AND _email=lower(_inv.email) THEN
    SELECT nullif(trim(first_name),'') INTO _name FROM public.profiles WHERE user_id=_inv.inviter_user_id;
    _result:=_result||jsonb_build_object('role',_inv.role,'personal_note',_inv.personal_note,'inviter_first_name',_name);
  END IF;
  RETURN _result;
END;
$$;

CREATE OR REPLACE FUNCTION public.activate_family_membership(_membership_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE _m public.family_memberships; _inv public.family_invitations;
BEGIN
  SELECT * INTO _m FROM public.family_memberships WHERE id=_membership_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membre introuvable'; END IF;
  PERFORM public.require_family_owner_locked(_m.household_id);
  SELECT * INTO _m FROM public.family_memberships WHERE id=_membership_id FOR UPDATE;
  IF _m.status='revoked' THEN RAISE EXCEPTION 'Une invitation révoquée doit être recréée'; END IF;
  IF _m.status='active' THEN RETURN jsonb_build_object('success',true,'id',_m.id,'already_active',true); END IF;
  SELECT * INTO _inv FROM public.family_invitations WHERE id=_m.invitation_id FOR UPDATE;
  IF NOT FOUND OR _inv.status IS DISTINCT FROM 'pending_review' OR _inv.revoked_at IS NOT NULL
    OR _inv.accepted_by IS DISTINCT FROM _m.user_id OR _inv.household_id IS DISTINCT FROM _m.household_id
    OR _inv.inviter_user_id IS DISTINCT FROM auth.uid() OR _inv.accepted_at IS NULL OR _inv.expires_at IS NULL
    OR _inv.accepted_at>=_inv.expires_at OR NOT EXISTS (SELECT 1 FROM auth.users u
      WHERE u.id=_m.user_id AND u.email_confirmed_at IS NOT NULL AND lower(u.email)=lower(_inv.email))
  THEN RAISE EXCEPTION 'Identité ou acceptation à reconfirmer'; END IF;
  UPDATE public.family_memberships SET status='active',updated_at=clock_timestamp() WHERE id=_m.id;
  INSERT INTO public.family_permission_audit(household_id,membership_id,invitation_id,actor_user_id,event_type)
    VALUES (_m.household_id,_m.id,_inv.id,auth.uid(),'membership_activated');
  -- Aucune permission automatique, y compris pour admin_familial.
  RETURN jsonb_build_object('success',true,'id',_m.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_family_member_role(_membership_id uuid, _role text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE _m public.family_memberships;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _role IS NULL OR _role NOT IN ('admin_familial','parent_responsable','coparent_invite','membre_adulte','enfant') THEN
    RAISE EXCEPTION 'Rôle invalide';
  END IF;
  SELECT * INTO _m FROM public.family_memberships WHERE id = _membership_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membre introuvable'; END IF;
  PERFORM public.require_family_owner_locked(_m.household_id);
  SELECT * INTO _m FROM public.family_memberships WHERE id = _membership_id FOR UPDATE;
  IF _m.status='revoked' THEN RAISE EXCEPTION 'Membre révoqué'; END IF;
  IF EXISTS (SELECT 1 FROM public.family_households h
    WHERE h.id = _m.household_id AND h.owner_user_id = _m.user_id) THEN
    RAISE EXCEPTION 'Le propriétaire conserve son rôle';
  END IF;
  UPDATE public.family_memberships SET role = _role, updated_at = now() WHERE id = _m.id;
  INSERT INTO public.family_permission_audit(household_id, membership_id, actor_user_id, event_type, metadata)
  VALUES (_m.household_id, _m.id, auth.uid(), 'membership_role_changed', jsonb_build_object('role', _role));
  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.grant_family_permission(
  _membership_id uuid, _profile_id uuid, _category text, _operation text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE _m public.family_memberships; _permission_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _m FROM public.family_memberships WHERE id = _membership_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membre introuvable'; END IF;
  PERFORM public.require_family_owner_locked(_m.household_id);
  SELECT * INTO _m FROM public.family_memberships WHERE id = _membership_id FOR UPDATE;
  IF _m.status IS DISTINCT FROM 'active' THEN RAISE EXCEPTION 'Membre non validé'; END IF;
  IF _category IS NULL OR _category NOT IN ('agenda','sante','documents','routines','observations','evolution','informations_personnelles') THEN
    RAISE EXCEPTION 'Catégorie invalide';
  END IF;
  IF _operation IS NULL OR _operation NOT IN ('read','create','update','delete') THEN RAISE EXCEPTION 'Opération invalide'; END IF;
  IF _operation <> 'read' AND NOT EXISTS (
    SELECT 1 FROM public.family_permissions fp
    WHERE fp.membership_id = _m.id
      AND COALESCE(fp.profile_id, '00000000-0000-0000-0000-000000000000'::uuid) =
          COALESCE(_profile_id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND fp.category = _category AND fp.operation = 'read' AND fp.revoked_at IS NULL
  ) THEN RAISE EXCEPTION 'read_permission_required'; END IF;
  IF _profile_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.family_profile_households ph
    JOIN public.family_medical_profiles p ON p.id=ph.profile_id
    JOIN public.family_households h ON h.id=ph.household_id
    WHERE ph.profile_id = _profile_id AND ph.household_id = _m.household_id
      AND p.user_id=h.owner_user_id AND h.owner_user_id=auth.uid()
  ) THEN RAISE EXCEPTION 'Profil hors foyer'; END IF;

  SELECT fp.id INTO _permission_id
  FROM public.family_permissions fp
  WHERE fp.membership_id = _m.id
    AND COALESCE(fp.profile_id, '00000000-0000-0000-0000-000000000000'::uuid) =
        COALESCE(_profile_id, '00000000-0000-0000-0000-000000000000'::uuid)
    AND fp.category = _category AND fp.operation = _operation
    AND fp.revoked_at IS NULL
  LIMIT 1;
  IF _permission_id IS NULL THEN
    INSERT INTO public.family_permissions(
      membership_id, household_id, profile_id, category, operation, granted_by
    ) VALUES (_m.id, _m.household_id, _profile_id, _category, _operation, auth.uid())
    RETURNING id INTO _permission_id;
  END IF;
  INSERT INTO public.family_permission_audit(
    household_id, membership_id, actor_user_id, event_type, metadata
  ) VALUES (_m.household_id, _m.id, auth.uid(), 'permission_granted', jsonb_build_object(
    'permission_id', _permission_id, 'profile_id', _profile_id,
    'category', _category, 'operation', _operation
  ));
  RETURN jsonb_build_object('success', true, 'id', _permission_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_family_permission(_permission_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE _p public.family_permissions; _now timestamptz; _ids jsonb;
BEGIN
  SELECT * INTO _p FROM public.family_permissions WHERE id=_permission_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Autorisation introuvable'; END IF;
  PERFORM public.require_family_owner_locked(_p.household_id);
  PERFORM 1 FROM public.family_memberships WHERE id=_p.membership_id FOR UPDATE;
  SELECT * INTO _p FROM public.family_permissions WHERE id=_permission_id FOR UPDATE;
  IF _p.revoked_at IS NOT NULL THEN RETURN jsonb_build_object('success',true,'already_revoked',true); END IF;
  _now:=clock_timestamp();
  WITH revoked AS (UPDATE public.family_permissions fp SET revoked_at=_now,revoked_by=auth.uid()
    WHERE fp.revoked_at IS NULL AND (fp.id=_p.id OR (_p.operation='read' AND fp.membership_id=_p.membership_id
      AND fp.profile_id IS NOT DISTINCT FROM _p.profile_id AND fp.category=_p.category)) RETURNING id)
    SELECT jsonb_agg(id) INTO _ids FROM revoked;
  INSERT INTO public.family_permission_audit(household_id,membership_id,actor_user_id,event_type,metadata)
    VALUES (_p.household_id,_p.membership_id,auth.uid(),'permission_revoked',jsonb_build_object('permission_id',_p.id,'revoked_permission_ids',_ids));
  RETURN jsonb_build_object('success',true,'revoked_permission_ids',_ids);
END;
$$;

-- Lecture des profils partagés sans politique SELECT invité sur la table contenant aussi la santé.
-- Le résultat ne contient jamais les champs médicaux sans droit sante/read explicite.
CREATE OR REPLACE FUNCTION public.get_shared_family_profiles()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object('id', p.id, 'first_name', p.first_name)
      || CASE WHEN public.has_family_permission(p.id, 'informations_personnelles', 'read') THEN
        jsonb_build_object(
          'nickname', p.nickname, 'relation', p.relation,
          'birth_date', p.birth_date, 'avatar_url', p.avatar_url,
          'interests', p.interests, 'sensitivities', p.sensitivities,
          'soothers', p.soothers, 'preferences', p.preferences,
          'communication_modes', p.communication_modes,
          'question_prefs', p.question_prefs, 'answer_prefs', p.answer_prefs,
          'picto_mode', p.picto_mode, 'picto_show_text', p.picto_show_text,
          'max_choices', p.max_choices
        ) ELSE '{}'::jsonb END
      || CASE WHEN public.has_family_permission(p.id, 'sante', 'read') THEN
        jsonb_build_object(
          'blood_type', p.blood_type, 'allergies', p.allergies,
          'diagnoses', p.diagnoses, 'current_treatments', p.current_treatments,
          'medical_history', p.medical_history, 'doctor_name', p.doctor_name,
          'doctor_phone', p.doctor_phone,
          'emergency_contact_name', p.emergency_contact_name,
          'emergency_contact_phone', p.emergency_contact_phone,
          'notes', p.notes, 'diagnosis_tags', p.diagnosis_tags
        ) ELSE '{}'::jsonb END
      ORDER BY p.created_at
    )
    FROM public.family_medical_profiles p
    JOIN public.family_profile_households ph ON ph.profile_id = p.id
    JOIN public.family_memberships m ON m.household_id = ph.household_id
    WHERE m.user_id = (select auth.uid()) AND m.status = 'active'
      AND (
        public.has_family_permission(p.id, 'informations_personnelles', 'read')
        OR public.has_family_permission(p.id, 'sante', 'read')
      )
  ), '[]'::jsonb);
END;
$$;


CREATE FUNCTION public.revoke_family_membership(_membership_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE _m public.family_memberships; _old record; _now timestamptz;
BEGIN
  SELECT * INTO _m FROM public.family_memberships WHERE id=_membership_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membre introuvable'; END IF;
  PERFORM public.require_family_owner_locked(_m.household_id);
  SELECT * INTO _m FROM public.family_memberships WHERE id=_membership_id FOR UPDATE;
  IF _m.user_id=auth.uid() THEN RAISE EXCEPTION 'Le propriétaire ne peut pas être révoqué'; END IF;
  IF _m.status='revoked' THEN RETURN jsonb_build_object('success',true,'already_revoked',true); END IF;
  _now:=clock_timestamp();
  FOR _old IN SELECT * FROM public.family_invitations WHERE household_id=_m.household_id
    AND (accepted_by=_m.user_id OR id=_m.invitation_id OR lower(email) IN
      (SELECT lower(email) FROM public.family_invitations WHERE household_id=_m.household_id AND accepted_by=_m.user_id))
    AND status IN ('pending','pending_review','accepted') FOR UPDATE LOOP
    UPDATE public.family_invitations SET status='revoked',revoked_at=_now,revoked_by=auth.uid() WHERE id=_old.id;
    INSERT INTO public.family_permission_audit(household_id,membership_id,invitation_id,actor_user_id,event_type,metadata)
      VALUES (_m.household_id,_m.id,_old.id,auth.uid(),'invitation_revoked',jsonb_build_object('previous_status',_old.status));
  END LOOP;
  UPDATE public.family_memberships SET status='revoked',revoked_at=_now,revoked_by=auth.uid(),updated_at=_now WHERE id=_m.id;
  UPDATE public.family_permissions SET revoked_at=_now,revoked_by=auth.uid() WHERE membership_id=_m.id AND revoked_at IS NULL;
  INSERT INTO public.family_permission_audit(household_id,membership_id,actor_user_id,event_type)
    VALUES (_m.household_id,_m.id,auth.uid(),'membership_revoked');
  RETURN jsonb_build_object('success',true,'id',_m.id);
END;
$$;

CREATE FUNCTION public.get_family_management(_household_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.family_households WHERE id=_household_id AND owner_user_id=auth.uid())
    THEN RAISE EXCEPTION 'Foyer introuvable'; END IF;
  RETURN jsonb_build_object(
    'household_id',_household_id,
    'memberships',coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.created_at) FROM public.family_memberships m WHERE m.household_id=_household_id),'[]'::jsonb),
    'profiles',coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'first_name',p.first_name) ORDER BY p.created_at)
      FROM public.family_profile_households ph JOIN public.family_medical_profiles p ON p.id=ph.profile_id
      WHERE ph.household_id=_household_id AND p.user_id=auth.uid()),'[]'::jsonb),
    'permissions',coalesce((SELECT jsonb_agg(to_jsonb(fp) ORDER BY fp.created_at) FROM public.family_permissions fp WHERE fp.household_id=_household_id),'[]'::jsonb),
    'invitations',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'email',i.email,'role',i.role,'member_role',i.member_role,'status',i.status,'accepted_by',i.accepted_by,'created_at',i.created_at,'expires_at',i.expires_at) ORDER BY i.created_at DESC)
      FROM public.family_invitations i WHERE i.household_id=_household_id),'[]'::jsonb));
END;
$$;

-- Reprise tracée : préserver accepted_by / accepted_at et consigner l'ancien statut.
DO $legacy_transition$
DECLARE _i public.family_invitations;
BEGIN
  FOR _i IN SELECT * FROM public.family_invitations WHERE status='accepted' ORDER BY household_id,id LOOP
    IF _i.household_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.family_households
      WHERE id=_i.household_id AND owner_user_id=_i.inviter_user_id) THEN
      RAISE EXCEPTION 'Ancienne invitation incohérente : %',_i.id;
    END IF;
    PERFORM 1 FROM public.family_households WHERE id=_i.household_id FOR UPDATE;
    INSERT INTO public.family_permission_audit(household_id,invitation_id,actor_user_id,event_type,metadata)
      VALUES (_i.household_id,_i.id,NULL,'legacy_invitation_pending_review',jsonb_build_object('source','lot02_migration','previous_status',_i.status,'accepted_by',_i.accepted_by,'accepted_at',_i.accepted_at));
    UPDATE public.family_invitations SET status='pending_review' WHERE id=_i.id AND status='accepted';
  END LOOP;
END;
$legacy_transition$;

-- Les politiques historiques restent byte-identiques. Les transitions passent par RPC.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.family_invitations FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.create_family_invitation(text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.accept_family_invitation(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.revoke_family_invitation(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.activate_family_membership(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_family_member_role(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.grant_family_permission(uuid, uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.revoke_family_permission(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_shared_family_profiles() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_family_invitation(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_family_invitation(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_family_invitation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_family_membership(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_family_member_role(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.grant_family_permission(uuid, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_family_permission(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_shared_family_profiles() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_family_invitation_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_family_invitation_by_token(text) TO anon, authenticated;


DO $function_privileges$
DECLARE _signature text;
BEGIN
  FOREACH _signature IN ARRAY ARRAY[
    'public.create_family_invitation(text,text,text)','public.accept_family_invitation(text)',
    'public.revoke_family_invitation(uuid)','public.activate_family_membership(uuid)',
    'public.set_family_member_role(uuid,text)','public.grant_family_permission(uuid,uuid,text,text)',
    'public.revoke_family_permission(uuid)','public.get_shared_family_profiles()',
    'public.revoke_family_membership(uuid)','public.get_family_management(uuid)'
  ] LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO postgres',_signature);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, service_role',_signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role',_signature);
    IF has_function_privilege('anon',_signature,'EXECUTE') THEN RAISE EXCEPTION 'EXECUTE anonyme indirect : %',_signature; END IF;
  END LOOP;
END;
$function_privileges$;
ALTER FUNCTION public.get_family_invitation_by_token(text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_family_invitation_by_token(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_family_invitation_by_token(text) TO anon,authenticated,service_role;
ALTER FUNCTION public.require_family_owner_locked(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.require_family_owner_locked(uuid) FROM PUBLIC,anon,authenticated,service_role;
ALTER FUNCTION public.validate_family_invitation() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.validate_family_invitation() FROM PUBLIC,anon,authenticated,service_role;
DO $final$
BEGIN
  IF has_function_privilege('anon','public.require_family_owner_locked(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.require_family_owner_locked(uuid)','EXECUTE')
    OR has_table_privilege('authenticated','public.family_invitations','INSERT,UPDATE,DELETE,TRUNCATE')
    OR has_any_column_privilege('authenticated','public.family_invitations','INSERT,UPDATE')
  THEN RAISE EXCEPTION 'Privilèges clients directs ou hérités excessifs'; END IF;
END;
$final$;
COMMIT;
