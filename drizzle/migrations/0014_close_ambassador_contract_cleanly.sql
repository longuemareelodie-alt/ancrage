-- Programme retiré : la fonction répond par un refus net au lieu d'une simple interdiction d'appel.
CREATE OR REPLACE FUNCTION public.accept_ambassador_contract(
  _full_name text, _contract_version text, _contract_hash text DEFAULT NULL, _user_agent text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'ambassador_program_closed';
END;
$$;
GRANT EXECUTE ON FUNCTION public.accept_ambassador_contract(text, text, text, text) TO anon, authenticated, service_role;