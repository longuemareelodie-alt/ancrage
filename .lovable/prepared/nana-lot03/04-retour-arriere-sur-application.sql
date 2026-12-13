-- NANA — RETOUR ARRIÈRE SÛR DU LOT 03, VERSION D'APPLICATION.
-- Suspend les accès délégués sans supprimer de données et sans rouvrir les sept accès globaux.
-- La transaction est gérée par l'outil de migration.

DO $$
DECLARE _item record;
BEGIN
  FOR _item IN SELECT * FROM (VALUES
    ('family_medical_documents'), ('family_medical_events'), ('family_vaccinations'),
    ('medications'), ('child_contacts'), ('appointments'), ('agenda_events'),
    ('autonomy_supports'), ('child_picto_photos'), ('child_notes'),
    ('child_situations'), ('pulse_child_states')
  ) AS v(table_name) LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Family shared read" ON public.%I', _item.table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Family shared create" ON public.%I', _item.table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Family shared update" ON public.%I', _item.table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Family shared delete" ON public.%I', _item.table_name);
  END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_shared_family_profiles() FROM authenticated, PUBLIC, anon;

DROP POLICY IF EXISTS "Family shared read observations" ON public.child_situation_observations;
DROP POLICY IF EXISTS "Family shared append observations" ON public.child_situation_observations;
DROP POLICY IF EXISTS "Family shared medical docs read" ON storage.objects;
DROP POLICY IF EXISTS "Family shared medical docs create" ON storage.objects;
DROP POLICY IF EXISTS "Family shared medical docs update" ON storage.objects;
DROP POLICY IF EXISTS "Family shared medical docs delete" ON storage.objects;
DROP POLICY IF EXISTS "Family shared child photos read" ON storage.objects;
DROP POLICY IF EXISTS "Family shared child photos create" ON storage.objects;
DROP POLICY IF EXISTS "Family shared child photos update" ON storage.objects;
DROP POLICY IF EXISTS "Family shared child photos delete" ON storage.objects;

-- Les observations restent append-only pendant le retour arrière.
-- Le propriétaire conserve lecture et ajout ; aucune réécriture n'est rouverte.
REVOKE UPDATE, DELETE ON public.child_situation_observations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.child_situation_observations TO authenticated;

DO $final$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE policyname = 'Shared read for accepted relatives'
       OR COALESCE(qual, '') ILIKE '%has_family_read_access%'
  ) THEN
    RAISE EXCEPTION 'LEGACY_FAMILY_POLICY_REACTIVATED';
  END IF;
END
$final$;
