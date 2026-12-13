-- Préparé, non appliqué : devis persistants et confirmation à propriétaire unique.
CREATE UNIQUE INDEX IF NOT EXISTS premium_activation_log_quote_payment_id_key
  ON public.premium_activation_log (payment_id)
  WHERE payment_id IS NOT NULL AND raw->>'quote_version' = '1';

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
  v_started_at timestamptz;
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
      jsonb_build_object(
        'quote_version', '1', 'currency', _currency,
        'final_cents', _legacy_expected_cents, 'legacy_quote', true
      ) || COALESCE(_legacy_raw, '{}'::jsonb)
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

  v_started_at := NULLIF(v_order.raw->>'processing_started_at', '')::timestamptz;
  IF v_order.status = 'processing'
     AND v_started_at IS NOT NULL
     AND v_started_at > now() - interval '15 minutes' THEN
    RETURN jsonb_build_object('status', 'in_progress', 'claim_id', v_order.id);
  END IF;

  UPDATE public.premium_activation_log
  SET status = 'processing',
      user_id = COALESCE(_user_id, user_id),
      source = 'mollie-webhook',
      message = 'Paid confirmation claimed',
      raw = raw || jsonb_build_object('processing_started_at', now())
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN jsonb_build_object('status', 'claimed', 'claim_id', v_order.id);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_premium_payment(text, uuid, integer, text, integer, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_premium_payment(text, uuid, integer, text, integer, jsonb)
  TO service_role;
