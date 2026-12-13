-- NANA — LOT 03, VERSION D'APPLICATION.
-- Remplace les sept anciennes lectures globales par les permissions du lot 02.
-- La transaction est gérée par l'outil de migration. Aucune donnée n'est supprimée.
-- Les espaces sans permission explicite restent privés.

DO $preflight$
BEGIN
  IF to_regprocedure('public.can_family_access(uuid,uuid,text,text)') IS NULL
     OR to_regprocedure('public.has_family_permission(uuid,text,text)') IS NULL
     OR to_regprocedure('public.get_shared_family_profiles()') IS NULL THEN
    RAISE EXCEPTION 'LOT02_REQUIRED';
  END IF;
  IF to_regclass('public.family_permissions') IS NULL
     OR to_regclass('public.family_memberships') IS NULL
     OR to_regclass('public.family_profile_households') IS NULL THEN
    RAISE EXCEPTION 'LOT01_REQUIRED';
  END IF;
END
$preflight$;

-- 1. Intégrité propriétaire/profil pour toute nouvelle écriture.
CREATE OR REPLACE FUNCTION public.enforce_family_profile_ownership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE _profile_owner uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Le propriétaire de la ligne est immuable';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.profile_id IS DISTINCT FROM OLD.profile_id THEN
    -- Seul le détachement ON DELETE SET NULL est accepté.
    IF NEW.profile_id IS NULL AND OLD.profile_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.family_medical_profiles p WHERE p.id = OLD.profile_id
    ) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Le rattachement enfant est immuable';
  END IF;
  IF NEW.profile_id IS NULL THEN RETURN NEW; END IF;
  SELECT p.user_id INTO _profile_owner FROM public.family_medical_profiles p WHERE p.id = NEW.profile_id;
  IF _profile_owner IS NULL OR _profile_owner <> NEW.user_id THEN
    RAISE EXCEPTION 'Le profil enfant n appartient pas au propriétaire de la ligne';
  END IF;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.enforce_family_profile_ownership() OWNER TO postgres;

DO $$
DECLARE _table text;
BEGIN
  FOREACH _table IN ARRAY ARRAY[
    'family_medical_documents', 'family_medical_events', 'family_vaccinations',
    'child_contacts', 'autonomy_supports', 'pulse_child_states', 'child_notes',
    'child_situations', 'child_situation_observations', 'child_picto_photos',
    'child_comm_history', 'appointments', 'agenda_events', 'medications', 'todo_items'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS family_profile_ownership ON public.%I', _table);
    EXECUTE format(
      'CREATE TRIGGER family_profile_ownership BEFORE INSERT OR UPDATE OF user_id, profile_id ON public.%I FOR EACH ROW EXECUTE FUNCTION public.enforce_family_profile_ownership()',
      _table
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_family_profile_owner_immutable()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Le propriétaire du profil est immuable';
  END IF;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.enforce_family_profile_owner_immutable() OWNER TO postgres;
DROP TRIGGER IF EXISTS family_profile_owner_immutable ON public.family_medical_profiles;
CREATE TRIGGER family_profile_owner_immutable
BEFORE UPDATE OF user_id ON public.family_medical_profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_family_profile_owner_immutable();

CREATE OR REPLACE FUNCTION public.enforce_child_observation_links()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE _situation_owner uuid; _situation_profile uuid; _contact_ok boolean;
BEGIN
  SELECT s.user_id, s.profile_id INTO _situation_owner, _situation_profile
  FROM public.child_situations s WHERE s.id = NEW.situation_id;
  IF _situation_owner IS NULL OR _situation_owner <> NEW.user_id
     OR _situation_profile IS DISTINCT FROM NEW.profile_id THEN
    RAISE EXCEPTION 'Situation, profil et observation incohérents';
  END IF;
  IF NEW.trusted_adult_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.child_contacts c
      WHERE c.id = NEW.trusted_adult_id AND c.user_id = NEW.user_id AND c.profile_id = NEW.profile_id
    ) INTO _contact_ok;
    IF NOT _contact_ok THEN RAISE EXCEPTION 'Contact de confiance hors profil'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.enforce_child_observation_links() OWNER TO postgres;
DROP TRIGGER IF EXISTS child_observation_links ON public.child_situation_observations;
CREATE TRIGGER child_observation_links
BEFORE INSERT OR UPDATE ON public.child_situation_observations
FOR EACH ROW EXECUTE FUNCTION public.enforce_child_observation_links();

CREATE OR REPLACE FUNCTION public.enforce_habit_check_ownership()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.habits h WHERE h.id = NEW.habit_id AND h.user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Habitude et validation incohérentes';
  END IF;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.enforce_habit_check_ownership() OWNER TO postgres;
DROP TRIGGER IF EXISTS habit_check_ownership ON public.habit_checks;
CREATE TRIGGER habit_check_ownership BEFORE INSERT OR UPDATE OF user_id, habit_id
ON public.habit_checks FOR EACH ROW EXECUTE FUNCTION public.enforce_habit_check_ownership();

CREATE OR REPLACE FUNCTION public.enforce_todo_situation_ownership()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE _situation_profile uuid;
BEGIN
  IF NEW.situation_id IS NULL THEN RETURN NEW; END IF;
  SELECT s.profile_id INTO _situation_profile FROM public.child_situations s
  WHERE s.id = NEW.situation_id AND s.user_id = NEW.user_id;
  IF _situation_profile IS NULL THEN RAISE EXCEPTION 'Situation hors propriétaire'; END IF;
  IF NEW.profile_id IS NOT NULL AND NEW.profile_id <> _situation_profile THEN
    RAISE EXCEPTION 'Profil de tâche et situation incohérents';
  END IF;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.enforce_todo_situation_ownership() OWNER TO postgres;
DROP TRIGGER IF EXISTS todo_situation_ownership ON public.todo_items;
CREATE TRIGGER todo_situation_ownership BEFORE INSERT OR UPDATE OF user_id, profile_id, situation_id
ON public.todo_items FOR EACH ROW EXECUTE FUNCTION public.enforce_todo_situation_ownership();

-- 2. Retrait des sept anciens accès globaux. Les politiques propriétaire restent en place.
DROP POLICY IF EXISTS "Shared read for accepted relatives" ON public.family_medical_profiles;
DROP POLICY IF EXISTS "Shared read for accepted relatives" ON public.family_medical_events;
DROP POLICY IF EXISTS "Shared read for accepted relatives" ON public.family_medical_documents;
DROP POLICY IF EXISTS "Shared read for accepted relatives" ON public.family_vaccinations;
DROP POLICY IF EXISTS "Shared read for accepted relatives" ON public.child_contacts;
DROP POLICY IF EXISTS "Shared read for accepted relatives" ON public.medications;
DROP POLICY IF EXISTS "Shared read for accepted relatives" ON public.appointments;

-- 3. Lecture filtrée des profils. user_id identifie le propriétaire pour les lectures
-- et chemins de fichiers ; les champs personnels et médicaux restent conditionnels.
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
      jsonb_build_object('id', p.id, 'user_id', p.user_id, 'first_name', p.first_name)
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
        OR public.has_family_permission(p.id, 'documents', 'read')
        OR public.has_family_permission(p.id, 'agenda', 'read')
        OR public.has_family_permission(p.id, 'routines', 'read')
        OR public.has_family_permission(p.id, 'observations', 'read')
        OR public.has_family_permission(p.id, 'evolution', 'read')
      )
  ), '[]'::jsonb);
END;
$$;
ALTER FUNCTION public.get_shared_family_profiles() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_shared_family_profiles() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shared_family_profiles() TO authenticated, service_role;

-- 4. Permissions explicites par foyer, membre, profil, catégorie et opération.
-- Aucune lecture directe invité sur family_medical_profiles : utiliser la RPC ci-dessus.
DO $$
DECLARE _item record;
BEGIN
  FOR _item IN SELECT * FROM (VALUES
    ('family_medical_documents', 'documents'),
    ('family_medical_events', 'sante'),
    ('family_vaccinations', 'sante'),
    ('medications', 'sante'),
    ('child_contacts', 'informations_personnelles'),
    ('appointments', 'agenda'),
    ('agenda_events', 'agenda'),
    ('autonomy_supports', 'routines'),
    ('child_picto_photos', 'routines'),
    ('child_notes', 'observations'),
    ('child_situations', 'observations'),
    ('pulse_child_states', 'evolution')
  ) AS v(table_name, category) LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', _item.table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Family shared read" ON public.%I', _item.table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Family shared create" ON public.%I', _item.table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Family shared update" ON public.%I', _item.table_name);
    EXECUTE format('DROP POLICY IF EXISTS "Family shared delete" ON public.%I', _item.table_name);
    EXECUTE format(
      'CREATE POLICY "Family shared read" ON public.%I FOR SELECT TO authenticated USING (public.can_family_access(user_id, profile_id, %L, %L))',
      _item.table_name, _item.category, 'read'
    );
    EXECUTE format(
      'CREATE POLICY "Family shared create" ON public.%I FOR INSERT TO authenticated WITH CHECK (public.can_family_access(user_id, profile_id, %L, %L))',
      _item.table_name, _item.category, 'create'
    );
    EXECUTE format(
      'CREATE POLICY "Family shared update" ON public.%I FOR UPDATE TO authenticated USING (public.can_family_access(user_id, profile_id, %L, %L)) WITH CHECK (public.can_family_access(user_id, profile_id, %L, %L))',
      _item.table_name, _item.category, 'update', _item.category, 'update'
    );
    EXECUTE format(
      'CREATE POLICY "Family shared delete" ON public.%I FOR DELETE TO authenticated USING (public.can_family_access(user_id, profile_id, %L, %L))',
      _item.table_name, _item.category, 'delete'
    );
  END LOOP;
END;
$$;

-- Les métadonnées de documents restent modifiables par leur propriétaire.
DROP POLICY IF EXISTS "Users update own family docs" ON public.family_medical_documents;
CREATE POLICY "Users update own family docs" ON public.family_medical_documents
FOR UPDATE TO authenticated
USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);

-- 5. Observations ajoutées seulement : aucune réécriture ordinaire de l'historique.
REVOKE UPDATE, DELETE ON public.child_situation_observations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.child_situation_observations TO authenticated;
DROP POLICY IF EXISTS "Owner manages observations" ON public.child_situation_observations;
DROP POLICY IF EXISTS "Owner reads observations" ON public.child_situation_observations;
DROP POLICY IF EXISTS "Owner appends observations" ON public.child_situation_observations;
CREATE POLICY "Owner reads observations" ON public.child_situation_observations
FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Owner appends observations" ON public.child_situation_observations
FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
DROP POLICY IF EXISTS "Family shared read observations" ON public.child_situation_observations;
DROP POLICY IF EXISTS "Family shared append observations" ON public.child_situation_observations;
CREATE POLICY "Family shared read observations" ON public.child_situation_observations
FOR SELECT TO authenticated
USING (public.can_family_access(user_id, profile_id, 'observations', 'read'));
CREATE POLICY "Family shared append observations" ON public.child_situation_observations
FOR INSERT TO authenticated
WITH CHECK (public.can_family_access(user_id, profile_id, 'observations', 'create'));

-- 6. Storage : mêmes droits que les métadonnées, chemins propriétaire/profil/fichier.
CREATE OR REPLACE FUNCTION public.can_family_storage_access(
  _object_name text, _category text, _operation text
)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE _parts text[]; _owner uuid; _profile uuid;
BEGIN
  _parts := storage.foldername(_object_name);
  IF array_length(_parts, 1) < 2 THEN RETURN false; END IF;
  IF _parts[1] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     OR _parts[2] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN false;
  END IF;
  _owner := _parts[1]::uuid; _profile := _parts[2]::uuid;
  RETURN public.can_family_access(_owner, _profile, _category, _operation);
END;
$$;
ALTER FUNCTION public.can_family_storage_access(text, text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.can_family_storage_access(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_family_storage_access(text, text, text) TO authenticated, service_role;

DROP POLICY IF EXISTS "Family shared medical docs read" ON storage.objects;
CREATE POLICY "Family shared medical docs read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'family-medical-docs' AND public.can_family_storage_access(name, 'documents', 'read'));
DROP POLICY IF EXISTS "Family shared medical docs create" ON storage.objects;
CREATE POLICY "Family shared medical docs create" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'family-medical-docs' AND public.can_family_storage_access(name, 'documents', 'create'));
DROP POLICY IF EXISTS "Family shared medical docs update" ON storage.objects;
CREATE POLICY "Family shared medical docs update" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'family-medical-docs' AND public.can_family_storage_access(name, 'documents', 'update'))
WITH CHECK (bucket_id = 'family-medical-docs' AND public.can_family_storage_access(name, 'documents', 'update'));
DROP POLICY IF EXISTS "Family shared medical docs delete" ON storage.objects;
CREATE POLICY "Family shared medical docs delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'family-medical-docs' AND public.can_family_storage_access(name, 'documents', 'delete'));

DROP POLICY IF EXISTS "Family shared child photos read" ON storage.objects;
CREATE POLICY "Family shared child photos read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'child-photos' AND public.can_family_storage_access(name, 'routines', 'read'));
DROP POLICY IF EXISTS "Family shared child photos create" ON storage.objects;
CREATE POLICY "Family shared child photos create" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'child-photos' AND public.can_family_storage_access(name, 'routines', 'create'));
DROP POLICY IF EXISTS "Family shared child photos update" ON storage.objects;
CREATE POLICY "Family shared child photos update" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'child-photos' AND public.can_family_storage_access(name, 'routines', 'update'))
WITH CHECK (bucket_id = 'child-photos' AND public.can_family_storage_access(name, 'routines', 'update'));
DROP POLICY IF EXISTS "Family shared child photos delete" ON storage.objects;
CREATE POLICY "Family shared child photos delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'child-photos' AND public.can_family_storage_access(name, 'routines', 'delete'));

-- Le helper historique n'est plus appelé par les politiques.
REVOKE EXECUTE ON FUNCTION public.has_family_read_access(uuid, uuid) FROM authenticated, PUBLIC, anon;

DO $final$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND policyname = 'Shared read for accepted relatives'
  ) THEN
    RAISE EXCEPTION 'LEGACY_FAMILY_POLICY_REMAINS';
  END IF;
END
$final$;
