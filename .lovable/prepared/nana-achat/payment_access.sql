-- Un paiement confirmé doit réellement ouvrir l'accès.
-- La protection lisait un réglage que le serveur d'API ne transmet plus : elle annulait
-- donc aussi l'activation faite par le serveur. auth.role() lit le rôle vérifié.
CREATE OR REPLACE FUNCTION public.protect_is_premium()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    NEW.is_premium := OLD.is_premium;
    NEW.plan_type := OLD.plan_type;
    NEW.has_initiation_access := OLD.has_initiation_access;
  END IF;
  RETURN NEW;
END;
$$;

-- L'étape « accès » n'est validée que si le profil a réellement changé : sinon la
-- confirmation échoue, Mollie la rejoue, et aucun email de bienvenue ne part.
CREATE OR REPLACE FUNCTION public.advance_premium_payment(
  _claim_id uuid, _owner uuid, _operation text, _user_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order public.premium_activation_log%ROWTYPE;
  v_steps jsonb;
  v_updated integer;
  v_applied boolean;
BEGIN
  SELECT * INTO v_order FROM public.premium_activation_log WHERE id = _claim_id FOR UPDATE;
  IF NOT FOUND OR v_order.status <> 'processing'
     OR v_order.raw->>'execution_owner' IS DISTINCT FROM _owner::text THEN
    RETURN jsonb_build_object('status', 'lost_owner', 'updated', 0);
  END IF;
  IF _user_id IS NOT NULL AND v_order.user_id IS NOT NULL AND _user_id <> v_order.user_id THEN
    RETURN jsonb_build_object('status', 'owner_mismatch', 'updated', 0);
  END IF;
  v_steps := COALESCE(v_order.raw->'steps', '{}'::jsonb);
  IF _operation = 'release' THEN
    UPDATE public.premium_activation_log SET status = 'error',
      message = 'Execution released; completed operations retained' WHERE id = _claim_id;
  ELSIF _operation = 'complete' THEN
    IF NOT v_steps @> '{"account":true,"premium":true,"activation_email":true,"welcome_email":true,"admin_email":true}'::jsonb THEN
      RETURN jsonb_build_object('status', 'incomplete', 'updated', 0);
    END IF;
    UPDATE public.premium_activation_log SET status = 'paid',
      raw = raw || jsonb_build_object('completed_at', now()), message = 'Paid operations completed'
      WHERE id = _claim_id;
  ELSIF _operation IN ('account', 'premium', 'activation_email', 'welcome_email', 'admin_email') THEN
    IF _operation IN ('account', 'premium') AND _user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'missing_user', 'updated', 0);
    END IF;
    IF _operation = 'premium' THEN
      UPDATE public.profiles SET is_premium = true, plan_type = 'paid', has_initiation_access = true
        WHERE user_id = _user_id
        RETURNING is_premium AND has_initiation_access AND plan_type = 'paid' INTO v_applied;
      IF NOT FOUND THEN RAISE EXCEPTION 'premium_profile_missing'; END IF;
      IF v_applied IS NOT TRUE THEN RAISE EXCEPTION 'premium_not_applied'; END IF;
    END IF;
    UPDATE public.premium_activation_log SET user_id = COALESCE(user_id, _user_id),
      raw = raw || jsonb_build_object(
        'steps', v_steps || jsonb_build_object(_operation, true),
        'lease_expires_at', now() + interval '5 minutes')
      WHERE id = _claim_id;
  ELSE
    RETURN jsonb_build_object('status', 'invalid_operation', 'updated', 0);
  END IF;
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN jsonb_build_object('status', CASE WHEN _operation = 'complete' THEN 'completed' ELSE 'advanced' END,
    'updated', v_updated);
END;
$$;
