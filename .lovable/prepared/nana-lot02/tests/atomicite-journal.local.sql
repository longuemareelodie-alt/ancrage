-- NON EXÉCUTÉ. psql sur base locale jetable nana_test_*, avec compte et jeton fictifs.
-- Variables psql requises : guest_id, invitation_token.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
  IF current_database() NOT LIKE 'nana_test_%' THEN RAISE EXCEPTION 'Test interdit sur une base non jetable'; END IF;
END $$;
SELECT set_config('nana.test_guest', :'guest_id', true);
SELECT set_config('nana.test_token', :'invitation_token', true);
CREATE FUNCTION public.nana_test_fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'nana_test_audit_failure'; END $$;
CREATE TRIGGER nana_test_fail_audit BEFORE INSERT ON public.family_permission_audit
FOR EACH ROW EXECUTE FUNCTION public.nana_test_fail_audit();
DO $$
DECLARE _before_count bigint; _before_inv jsonb; _after_inv jsonb; _failed boolean:=false;
BEGIN
  SELECT count(*) INTO _before_count FROM public.family_memberships;
  SELECT to_jsonb(i) INTO _before_inv FROM public.family_invitations i WHERE token=current_setting('nana.test_token');
  IF _before_inv IS NULL OR _before_inv->>'status'<>'pending' THEN RAISE EXCEPTION 'Fixture valide pending requise'; END IF;
  PERFORM set_config('request.jwt.claim.sub',current_setting('nana.test_guest'),true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('nana.test_guest'),'role','authenticated')::text,true);
  BEGIN
    PERFORM public.accept_family_invitation(current_setting('nana.test_token'));
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM<>'nana_test_audit_failure' THEN RAISE; END IF;
    _failed:=true;
  END;
  IF NOT _failed THEN RAISE EXCEPTION 'Le journal doit provoquer un échec contrôlé'; END IF;
  SELECT to_jsonb(i) INTO _after_inv FROM public.family_invitations i WHERE token=current_setting('nana.test_token');
  IF _before_inv IS DISTINCT FROM _after_inv OR _before_count<>(SELECT count(*) FROM public.family_memberships)
    THEN RAISE EXCEPTION 'Écriture partiellement validée sans journal'; END IF;
END $$;
ROLLBACK;
