-- Reprise automatique d'une confirmation interrompue.
-- Une exécution détient la ligne pendant un bail court, renouvelé à chaque étape confirmée.
-- Si elle s'arrête brutalement, la livraison suivante reprend la ligne une fois le bail expiré,
-- avec un nouveau jeton : l'ancienne exécution ne peut plus rien avancer ni clôturer.
CREATE OR REPLACE FUNCTION public.claim_premium_payment(
  _payment_id text,
  _user_id uuid,
  _paid_cents integer,
  _currency text,
  _legacy_expected_cents integer,
  _legacy_raw jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.premium_activation_log%ROWTYPE;
  v_owner uuid := gen_random_uuid();
  v_lease timestamptz;
  v_resumed boolean := false;
BEGIN
  IF _payment_id IS NULL OR _payment_id !~ '^tr_[A-Za-z0-9]+$'
     OR _paid_cents IS NULL OR _paid_cents < 0 OR _currency IS NULL THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'invalid_claim');
  END IF;

  SELECT * INTO v_order
  FROM public.premium_activation_log
  WHERE payment_id = _payment_id AND raw->>'quote_version' = '1'
  FOR UPDATE;

  -- Les paiements déjà ouverts conservent leur devis Mollie d'origine.
  IF NOT FOUND THEN
    IF _legacy_expected_cents IS NULL OR _legacy_expected_cents < 100 THEN
      RETURN jsonb_build_object('status', 'error', 'error', 'payment_quote_missing');
    END IF;

    INSERT INTO public.premium_activation_log (
      user_id, payment_id, status, amount, source, message, raw
    ) VALUES (
      _user_id, _payment_id, 'created', _legacy_expected_cents,
      'mollie-webhook', 'Legacy payment quote restored from Mollie metadata',
      COALESCE(_legacy_raw, '{}'::jsonb) || jsonb_build_object(
        'quote_version', '1', 'currency', _currency,
        'final_cents', _legacy_expected_cents, 'legacy_quote', true
      )
    )
    ON CONFLICT DO NOTHING
    RETURNING * INTO v_order;

    IF NOT FOUND THEN
      SELECT * INTO v_order
      FROM public.premium_activation_log
      WHERE payment_id = _payment_id AND raw->>'quote_version' = '1'
      FOR UPDATE;
    END IF;
  END IF;

  IF v_order.id IS NULL THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'payment_quote_missing');
  END IF;

  IF v_order.status = 'paid' THEN
    RETURN jsonb_build_object(
      'status', 'already_processed', 'claim_id', v_order.id,
      'user_id', v_order.user_id, 'first_activated_at', v_order.created_at
    );
  END IF;

  IF _paid_cents IS DISTINCT FROM v_order.amount
     OR _currency IS DISTINCT FROM v_order.raw->>'currency' THEN
    RETURN jsonb_build_object(
      'status', 'error', 'error', 'amount_validation_failed',
      'expected_cents', v_order.amount,
      'expected_currency', v_order.raw->>'currency'
    );
  END IF;

  -- Une exécution vivante garde la ligne ; une exécution morte la rend à l'expiration du bail.
  IF v_order.status = 'processing' THEN
    v_lease := COALESCE(
      (v_order.raw->>'lease_expires_at')::timestamptz,
      (v_order.raw->>'processing_started_at')::timestamptz + interval '5 minutes',
      now()
    );
    IF v_lease > now() THEN
      RETURN jsonb_build_object('status', 'in_progress', 'claim_id', v_order.id,
        'lease_expires_at', v_lease);
    END IF;
    v_resumed := true;
  END IF;
  IF v_order.user_id IS NOT NULL AND _user_id IS NOT NULL
     AND v_order.user_id IS DISTINCT FROM _user_id THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'payment_owner_mismatch');
  END IF;

  UPDATE public.premium_activation_log
  SET status = 'processing',
      user_id = COALESCE(_user_id, user_id),
      source = 'mollie-webhook',
      message = CASE WHEN v_resumed THEN 'Interrupted confirmation resumed' ELSE 'Paid confirmation claimed' END,
      raw = COALESCE(raw, '{}'::jsonb) || jsonb_build_object(
        'processing_started_at', now(),
        'lease_expires_at', now() + interval '5 minutes',
        'execution_owner', v_owner,
        'resume_count', COALESCE((raw->>'resume_count')::integer, 0) + CASE WHEN v_resumed THEN 1 ELSE 0 END
      )
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN jsonb_build_object('status', 'claimed', 'claim_id', v_order.id, 'owner', v_owner,
    'resumed', v_resumed, 'steps', COALESCE(v_order.raw->'steps', '{}'::jsonb));
END;
$$;

REVOKE ALL ON FUNCTION public.claim_premium_payment(text, uuid, integer, text, integer, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_premium_payment(text, uuid, integer, text, integer, jsonb)
  TO service_role;


-- Avancement et clôture réservés au détenteur du jeton ; chaque étape confirmée renouvelle le bail.
CREATE OR REPLACE FUNCTION public.advance_premium_payment(
  _claim_id uuid, _owner uuid, _operation text, _user_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order public.premium_activation_log%ROWTYPE;
  v_steps jsonb;
  v_updated integer;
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
        WHERE user_id = _user_id;
      GET DIAGNOSTICS v_updated = ROW_COUNT;
      IF v_updated <> 1 THEN RAISE EXCEPTION 'premium_profile_missing'; END IF;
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
REVOKE ALL ON FUNCTION public.advance_premium_payment(uuid, uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.advance_premium_payment(uuid, uuid, text, uuid) TO service_role;
