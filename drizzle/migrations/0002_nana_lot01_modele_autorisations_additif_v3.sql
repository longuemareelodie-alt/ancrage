-- NANA / Éclosia — LOT 1 ADDITIF, VERSION FIGÉE APRÈS CONTRÔLES PRÉALABLES.
-- Snapshot Cloud de référence confirmé par la propriétaire : 13 décembre 2026 à 03:41:41 UTC.
-- Aucune politique historique n'est retirée ici. Aucune invitation n'est supprimée.
-- Ce lot seul ne ferme pas encore l'ancien partage global : la bascule est le lot 03.
-- Version corrigée V3 : préparation seulement, aucune exécution autorisée.
-- Réexécution autorisée seulement sur les objets identiques de ce lot V3, avant lots suivants.
-- Une collision ou une divergence arrête la transaction ; aucun historique n'est écrasé.
-- Prérequis : sauvegarde vérifiée et autorisation explicite avant application.

SET LOCAL search_path = pg_catalog, public;

-- Refuser les collisions avec un objet qui ne provient pas de ce lot.
DO $guard$
DECLARE _name text; _oid oid; _fingerprint text;
BEGIN
  FOREACH _name IN ARRAY ARRAY['family_households','family_memberships',
    'family_profile_households','family_permissions','family_permission_audit'] LOOP
    _oid := to_regclass('public.' || _name);
    SELECT md5(jsonb_build_object(
      'columns', (SELECT jsonb_agg(jsonb_build_array(a.attname, a.atttypid, a.atttypmod,
        a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin,d.adrelid)) ORDER BY a.attnum)
        FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
        WHERE a.attrelid=_oid AND a.attnum>0 AND NOT a.attisdropped),
      'constraints', (SELECT jsonb_agg(jsonb_build_array(conname,pg_get_constraintdef(oid),convalidated)
        ORDER BY conname) FROM pg_constraint WHERE conrelid=_oid),
      'indexes', (SELECT jsonb_agg(jsonb_build_array(pg_get_indexdef(indexrelid),indisvalid)
        ORDER BY indexrelid::regclass::text) FROM pg_index WHERE indrelid=_oid)
    )::text) INTO _fingerprint;
    IF _oid IS NOT NULL AND (
      obj_description(_oid, 'pg_class') IS DISTINCT FROM 'NANA_LOT01_V3:' || _fingerprint
      OR (SELECT relowner FROM pg_class WHERE oid = _oid) <> 'postgres'::regrole
    ) THEN
      RAISE EXCEPTION 'Collision ou propriétaire inattendu : public.%', _name;
    END IF;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres'
    AND (rolsuper OR rolbypassrls))
    OR NOT has_schema_privilege('postgres', 'public', 'CREATE')
    OR NOT has_table_privilege('postgres', 'public.family_medical_profiles', 'SELECT')
    OR NOT has_function_privilege('postgres', 'auth.uid()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Propriétaire postgres : privilèges nécessaires absents';
  END IF;
  IF pg_has_role('anon', 'postgres', 'MEMBER')
    OR pg_has_role('authenticated', 'postgres', 'MEMBER')
    OR has_schema_privilege('anon', 'public', 'CREATE')
    OR has_schema_privilege('authenticated', 'public', 'CREATE') THEN
    RAISE EXCEPTION 'Un rôle client peut modifier les objets protégés';
  END IF;
END;
$guard$;

CREATE TABLE IF NOT EXISTS public.family_households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id)
);

ALTER TABLE public.family_invitations
  ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.family_households(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS member_role text,
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz,
  ADD COLUMN IF NOT EXISTS revoked_by uuid;

CREATE TABLE IF NOT EXISTS public.family_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.family_households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL,
  status text NOT NULL DEFAULT 'pending_review',
  invitation_id uuid REFERENCES public.family_invitations(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid,
  UNIQUE (household_id, user_id),
  CONSTRAINT family_memberships_role_check CHECK (role IN (
    'admin_familial', 'parent_responsable', 'coparent_invite', 'membre_adulte', 'enfant'
  )),
  CONSTRAINT family_memberships_status_check CHECK (status IN (
    'pending_review', 'active', 'revoked'
  ))
);

DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.family_memberships_invitation_unique') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.family_memberships_invitation_unique')
      AND i.indrelid='public.family_memberships'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createuniqueindexfamily_memberships_invitation_uniqueonfamily_membershipsinvitation_idwhereinvitation_idisnotnull' THEN
      RAISE EXCEPTION 'Index existant divergent : family_memberships_invitation_unique';
    END IF;
  ELSE
    EXECUTE $definition$CREATE UNIQUE INDEX IF NOT EXISTS family_memberships_invitation_unique
  ON public.family_memberships(invitation_id) WHERE invitation_id IS NOT NULL;$definition$;
  END IF;
END;
$index_guard$;
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.family_memberships_user_household_idx') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.family_memberships_user_household_idx')
      AND i.indrelid='public.family_memberships'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createindexfamily_memberships_user_household_idxonfamily_membershipsuser_id,household_idwherestatus=''active''' THEN
      RAISE EXCEPTION 'Index existant divergent : family_memberships_user_household_idx';
    END IF;
  ELSE
    EXECUTE $definition$CREATE INDEX IF NOT EXISTS family_memberships_user_household_idx
  ON public.family_memberships(user_id, household_id) WHERE status = 'active';$definition$;
  END IF;
END;
$index_guard$;
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.family_memberships_household_idx') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.family_memberships_household_idx')
      AND i.indrelid='public.family_memberships'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createindexfamily_memberships_household_idxonfamily_membershipshousehold_id,status' THEN
      RAISE EXCEPTION 'Index existant divergent : family_memberships_household_idx';
    END IF;
  ELSE
    EXECUTE $definition$CREATE INDEX IF NOT EXISTS family_memberships_household_idx
  ON public.family_memberships(household_id, status);$definition$;
  END IF;
END;
$index_guard$;

CREATE TABLE IF NOT EXISTS public.family_profile_households (
  profile_id uuid PRIMARY KEY REFERENCES public.family_medical_profiles(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.family_households(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.family_profile_households_household_idx') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.family_profile_households_household_idx')
      AND i.indrelid='public.family_profile_households'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createindexfamily_profile_households_household_idxonfamily_profile_householdshousehold_id,profile_id' THEN
      RAISE EXCEPTION 'Index existant divergent : family_profile_households_household_idx';
    END IF;
  ELSE
    EXECUTE $definition$CREATE INDEX IF NOT EXISTS family_profile_households_household_idx
  ON public.family_profile_households(household_id, profile_id);$definition$;
  END IF;
END;
$index_guard$;

CREATE TABLE IF NOT EXISTS public.family_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id uuid NOT NULL REFERENCES public.family_memberships(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.family_households(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES public.family_medical_profiles(id) ON DELETE CASCADE,
  category text NOT NULL,
  operation text NOT NULL,
  granted_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid,
  CONSTRAINT family_permissions_category_check CHECK (category IN (
    'agenda', 'sante', 'documents', 'routines', 'observations', 'evolution',
    'informations_personnelles'
  )),
  CONSTRAINT family_permissions_operation_check CHECK (operation IN (
    'read', 'create', 'update', 'delete'
  ))
);

-- Cohérence imposée par clés étrangères composites, pas seulement par les fonctions.
DO $constraint$
DECLARE _definition text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO _definition FROM pg_constraint
  WHERE conrelid = 'public.family_memberships'::regclass AND conname = 'family_memberships_id_household_unique';
  IF FOUND THEN
    IF lower(regexp_replace(replace(_definition, 'public.', ''), '\s+', '', 'g'))
      <> 'unique(id,household_id)' THEN
      RAISE EXCEPTION 'Contrainte divergente : family_memberships_id_household_unique';
    END IF;
  ELSE
    ALTER TABLE public.family_memberships ADD CONSTRAINT family_memberships_id_household_unique UNIQUE (id, household_id);
  END IF;
END;
$constraint$;
DO $constraint$
DECLARE _definition text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO _definition FROM pg_constraint
  WHERE conrelid = 'public.family_profile_households'::regclass AND conname = 'family_profile_households_profile_household_unique';
  IF FOUND THEN
    IF lower(regexp_replace(replace(_definition, 'public.', ''), '\s+', '', 'g'))
      <> 'unique(profile_id,household_id)' THEN
      RAISE EXCEPTION 'Contrainte divergente : family_profile_households_profile_household_unique';
    END IF;
  ELSE
    ALTER TABLE public.family_profile_households ADD CONSTRAINT family_profile_households_profile_household_unique UNIQUE (profile_id, household_id);
  END IF;
END;
$constraint$;
DO $constraint$
DECLARE _definition text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO _definition FROM pg_constraint
  WHERE conrelid = 'public.family_permissions'::regclass AND conname = 'family_permissions_membership_household_fkey';
  IF FOUND THEN
    IF lower(regexp_replace(replace(_definition, 'public.', ''), '\s+', '', 'g'))
      <> 'foreignkey(membership_id,household_id)referencesfamily_memberships(id,household_id)ondeletecascade' THEN
      RAISE EXCEPTION 'Contrainte divergente : family_permissions_membership_household_fkey';
    END IF;
  ELSE
    ALTER TABLE public.family_permissions ADD CONSTRAINT family_permissions_membership_household_fkey FOREIGN KEY (membership_id, household_id) REFERENCES public.family_memberships(id, household_id) ON DELETE CASCADE;
  END IF;
END;
$constraint$;
DO $constraint$
DECLARE _definition text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO _definition FROM pg_constraint
  WHERE conrelid = 'public.family_permissions'::regclass AND conname = 'family_permissions_profile_household_fkey';
  IF FOUND THEN
    IF lower(regexp_replace(replace(_definition, 'public.', ''), '\s+', '', 'g'))
      <> 'foreignkey(profile_id,household_id)referencesfamily_profile_households(profile_id,household_id)ondeletecascade' THEN
      RAISE EXCEPTION 'Contrainte divergente : family_permissions_profile_household_fkey';
    END IF;
  ELSE
    ALTER TABLE public.family_permissions ADD CONSTRAINT family_permissions_profile_household_fkey FOREIGN KEY (profile_id, household_id) REFERENCES public.family_profile_households(profile_id, household_id) ON DELETE CASCADE;
  END IF;
END;
$constraint$;

-- profile_id NULL signifie « tous les profils du foyer » et n'est jamais attribué implicitement.
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.family_permissions_active_unique') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.family_permissions_active_unique')
      AND i.indrelid='public.family_permissions'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createuniqueindexfamily_permissions_active_uniqueonfamily_permissionsmembership_id,coalesceprofile_id,''00000000-0000-0000-0000-000000000000''::uuid,category,operationwhererevoked_atisnull' THEN
      RAISE EXCEPTION 'Index existant divergent : family_permissions_active_unique';
    END IF;
  ELSE
    EXECUTE $definition$CREATE UNIQUE INDEX IF NOT EXISTS family_permissions_active_unique
  ON public.family_permissions(
    membership_id, COALESCE(profile_id, '00000000-0000-0000-0000-000000000000'::uuid),
    category, operation
  ) WHERE revoked_at IS NULL;$definition$;
  END IF;
END;
$index_guard$;
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.family_permissions_lookup_idx') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.family_permissions_lookup_idx')
      AND i.indrelid='public.family_permissions'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createindexfamily_permissions_lookup_idxonfamily_permissionsmembership_id,profile_id,category,operationwhererevoked_atisnull' THEN
      RAISE EXCEPTION 'Index existant divergent : family_permissions_lookup_idx';
    END IF;
  ELSE
    EXECUTE $definition$CREATE INDEX IF NOT EXISTS family_permissions_lookup_idx
  ON public.family_permissions(membership_id, profile_id, category, operation)
  WHERE revoked_at IS NULL;$definition$;
  END IF;
END;
$index_guard$;
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.family_permissions_household_idx') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.family_permissions_household_idx')
      AND i.indrelid='public.family_permissions'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createindexfamily_permissions_household_idxonfamily_permissionshousehold_id,profile_id,category,operationwhererevoked_atisnull' THEN
      RAISE EXCEPTION 'Index existant divergent : family_permissions_household_idx';
    END IF;
  ELSE
    EXECUTE $definition$CREATE INDEX IF NOT EXISTS family_permissions_household_idx
  ON public.family_permissions(household_id, profile_id, category, operation)
  WHERE revoked_at IS NULL;$definition$;
  END IF;
END;
$index_guard$;

CREATE TABLE IF NOT EXISTS public.family_permission_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  household_id uuid NOT NULL REFERENCES public.family_households(id) ON DELETE CASCADE,
  membership_id uuid REFERENCES public.family_memberships(id) ON DELETE SET NULL,
  invitation_id uuid REFERENCES public.family_invitations(id) ON DELETE SET NULL,
  actor_user_id uuid,
  event_type text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.family_permission_audit_household_idx') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.family_permission_audit_household_idx')
      AND i.indrelid='public.family_permission_audit'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createindexfamily_permission_audit_household_idxonfamily_permission_audithousehold_id,created_atdesc' THEN
      RAISE EXCEPTION 'Index existant divergent : family_permission_audit_household_idx';
    END IF;
  ELSE
    EXECUTE $definition$CREATE INDEX IF NOT EXISTS family_permission_audit_household_idx
  ON public.family_permission_audit(household_id, created_at DESC);$definition$;
  END IF;
END;
$index_guard$;

-- Les lignes historiques sans enfant restent des lignes au niveau du foyer.
-- Elles ne deviennent visibles que si une autorisation foyer (profile_id NULL) est explicite.
ALTER TABLE public.medications
  ADD COLUMN IF NOT EXISTS profile_id uuid;
ALTER TABLE public.agenda_events
  ADD COLUMN IF NOT EXISTS profile_id uuid;

-- Ajouter ou valider les FK même si les colonnes existaient déjà sans contrainte.
-- Toute FK incompatible sur la même colonne provoque un arrêt explicite.
DO $add_profile_fks$
DECLARE
  _r record;
  _source_att smallint;
  _target_att smallint;
  _fk record;
  _constraint_name text;
  _has_orphans boolean;
BEGIN
  FOR _r IN SELECT * FROM (VALUES
    ('family_invitations','household_id','family_households','id','family_invitations_household_id_fkey'),
    ('medications','profile_id','family_medical_profiles','id','medications_profile_id_fkey'),
    ('agenda_events','profile_id','family_medical_profiles','id','agenda_events_profile_id_fkey')
  ) AS x(source_table, source_column, target_table, target_column, constraint_name)
  LOOP
    SELECT attnum INTO _source_att FROM pg_attribute
    WHERE attrelid = to_regclass('public.' || _r.source_table)
      AND attname = _r.source_column AND NOT attisdropped AND atttypid = 'uuid'::regtype;
    SELECT attnum INTO _target_att FROM pg_attribute
    WHERE attrelid = to_regclass('public.' || _r.target_table)
      AND attname = _r.target_column AND NOT attisdropped AND atttypid = 'uuid'::regtype;
    IF _source_att IS NULL OR _target_att IS NULL THEN
      RAISE EXCEPTION 'Colonne UUID requise absente/incompatible : %.% ou %.%',
        _r.source_table, _r.source_column, _r.target_table, _r.target_column;
    END IF;

    SELECT c.oid, c.confrelid, c.confkey, c.confdeltype, c.convalidated
      INTO _fk
    FROM pg_constraint c
    WHERE c.conrelid = to_regclass('public.' || _r.source_table)
      AND c.contype = 'f' AND c.conkey = ARRAY[_source_att]::smallint[]
    LIMIT 1;

    IF FOUND THEN
      IF _fk.confrelid <> to_regclass('public.' || _r.target_table)
        OR _fk.confkey <> ARRAY[_target_att]::smallint[]
        OR _fk.confdeltype <> 'n' THEN
        RAISE EXCEPTION 'FK incompatible sur %.%', _r.source_table, _r.source_column;
      END IF;
      IF NOT _fk.convalidated THEN
        EXECUTE format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I',
          _r.source_table, (SELECT conname FROM pg_constraint WHERE oid = _fk.oid));
      END IF;
    ELSE
      EXECUTE format(
        'SELECT EXISTS (SELECT 1 FROM public.%I s LEFT JOIN public.%I t ON t.%I = s.%I WHERE s.%I IS NOT NULL AND t.%I IS NULL)',
        _r.source_table, _r.target_table, _r.target_column,
        _r.source_column, _r.source_column, _r.target_column
      ) INTO _has_orphans;
      IF _has_orphans THEN
        RAISE EXCEPTION 'Valeurs orphelines : %.% ; aucune donnée modifiée',
          _r.source_table, _r.source_column;
      END IF;
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%I(%I) ON DELETE SET NULL',
        _r.source_table, _r.constraint_name, _r.source_column,
        _r.target_table, _r.target_column);
    END IF;
  END LOOP;
END;
$add_profile_fks$;
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.medications_profile_idx') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.medications_profile_idx')
      AND i.indrelid='public.medications'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createindexmedications_profile_idxonmedicationsprofile_id' THEN
      RAISE EXCEPTION 'Index existant divergent : medications_profile_idx';
    END IF;
  ELSE
    EXECUTE $definition$CREATE INDEX IF NOT EXISTS medications_profile_idx ON public.medications(profile_id);$definition$;
  END IF;
END;
$index_guard$;
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.agenda_events_profile_idx') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.agenda_events_profile_idx')
      AND i.indrelid='public.agenda_events'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createindexagenda_events_profile_idxonagenda_eventsprofile_id' THEN
      RAISE EXCEPTION 'Index existant divergent : agenda_events_profile_idx';
    END IF;
  ELSE
    EXECUTE $definition$CREATE INDEX IF NOT EXISTS agenda_events_profile_idx ON public.agenda_events(profile_id);$definition$;
  END IF;
END;
$index_guard$;
-- La colonne et sa FK existent actuellement ; aucune modification si conformes.
-- Si absente à l'application, ajout nullable ; les rendez-vous existants restent intacts.
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS profile_id uuid;
DO $appointment$
DECLARE _att smallint;
BEGIN
  SELECT attnum INTO _att FROM pg_attribute
  WHERE attrelid = 'public.appointments'::regclass AND attname = 'profile_id'
    AND NOT attisdropped AND atttypid = 'uuid'::regtype;
  IF _att IS NULL THEN RAISE EXCEPTION 'appointments.profile_id doit être UUID'; END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.appointments'::regclass
    AND contype='f' AND conkey=ARRAY[_att] AND (
      confrelid <> 'public.family_medical_profiles'::regclass
      OR confkey <> ARRAY[(SELECT attnum FROM pg_attribute
        WHERE attrelid='public.family_medical_profiles'::regclass AND attname='id')]::smallint[]
    )) THEN RAISE EXCEPTION 'FK appointments.profile_id incompatible'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.appointments'::regclass
    AND contype='f' AND conkey=ARRAY[_att]
    AND confrelid='public.family_medical_profiles'::regclass AND convalidated) THEN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.appointments'::regclass
      AND contype='f' AND conkey=ARRAY[_att]) THEN
      RAISE EXCEPTION 'FK appointments.profile_id existante non validée';
    END IF;
    ALTER TABLE public.appointments ADD CONSTRAINT appointments_profile_id_fkey
      FOREIGN KEY (profile_id) REFERENCES public.family_medical_profiles(id) ON DELETE SET NULL;
  END IF;
END;
$appointment$;
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.appointments_profile_idx') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.appointments_profile_idx')
      AND i.indrelid='public.appointments'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createindexappointments_profile_idxonappointmentsprofile_id' THEN
      RAISE EXCEPTION 'Index existant divergent : appointments_profile_idx';
    END IF;
  ELSE
    EXECUTE $definition$CREATE INDEX IF NOT EXISTS appointments_profile_idx ON public.appointments(profile_id);$definition$;
  END IF;
END;
$index_guard$;
DO $index_guard$
DECLARE _definition text;
BEGIN
  IF to_regclass('public.family_invitations_household_idx') IS NOT NULL THEN
    SELECT pg_get_indexdef(i.indexrelid) INTO _definition FROM pg_index i
    WHERE i.indexrelid=to_regclass('public.family_invitations_household_idx')
      AND i.indrelid='public.family_invitations'::regclass AND i.indisvalid AND i.indisready;
    IF _definition IS NULL OR lower(regexp_replace(
      replace(replace(replace(_definition, 'public.', ''), ' USING btree', ''), '::text', ''),
      '[[:space:]()]', '', 'g')) <> 'createindexfamily_invitations_household_idxonfamily_invitationshousehold_id,status' THEN
      RAISE EXCEPTION 'Index existant divergent : family_invitations_household_idx';
    END IF;
  ELSE
    EXECUTE $definition$CREATE INDEX IF NOT EXISTS family_invitations_household_idx
  ON public.family_invitations(household_id, status);$definition$;
  END IF;
END;
$index_guard$;

-- IF NOT EXISTS ne masque pas une colonne existante incompatible.
DO $columns$
DECLARE _r record; _att smallint; _id_att smallint;
BEGIN
  FOR _r IN SELECT * FROM (VALUES
    ('family_invitations','household_id','uuid'),
    ('family_invitations','member_role','text'),
    ('family_invitations','revoked_at','timestamptz'),
    ('family_invitations','revoked_by','uuid'),
    ('medications','profile_id','uuid'), ('agenda_events','profile_id','uuid'),
    ('appointments','profile_id','uuid')
  ) AS x(table_name,column_name,type_name) LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_attribute
      WHERE attrelid=to_regclass('public.'||_r.table_name) AND attname=_r.column_name
        AND atttypid=to_regtype(_r.type_name) AND NOT attisdropped AND NOT attnotnull) THEN
      RAISE EXCEPTION 'Colonne additive incompatible : %.%', _r.table_name,_r.column_name;
    END IF;
  END LOOP;
  FOR _r IN SELECT * FROM (VALUES
    ('family_invitations','household_id','family_households','n'),
    ('medications','profile_id','family_medical_profiles','n'),
    ('agenda_events','profile_id','family_medical_profiles','n')
  ) AS x(table_name,column_name,target_table,delete_action) LOOP
    SELECT attnum INTO _att FROM pg_attribute
      WHERE attrelid=to_regclass('public.'||_r.table_name) AND attname=_r.column_name;
    SELECT attnum INTO _id_att FROM pg_attribute
      WHERE attrelid=to_regclass('public.'||_r.target_table) AND attname='id';
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid=to_regclass('public.'||_r.table_name) AND contype='f'
        AND conkey=ARRAY[_att] AND confrelid=to_regclass('public.'||_r.target_table)
        AND confkey=ARRAY[_id_att] AND confdeltype::text=_r.delete_action AND convalidated)
      OR EXISTS (SELECT 1 FROM pg_constraint
        WHERE conrelid=to_regclass('public.'||_r.table_name) AND contype='f' AND conkey=ARRAY[_att]
          AND (confrelid<>to_regclass('public.'||_r.target_table) OR confkey<>ARRAY[_id_att]
            OR confdeltype::text<>_r.delete_action OR NOT convalidated)) THEN
      RAISE EXCEPTION 'FK additive incompatible : %.%', _r.table_name,_r.column_name;
    END IF;
  END LOOP;
END;
$columns$;

-- Un foyer par compte propriétaire dans le modèle actuel. Les foyers couvrent profils et invitations.
INSERT INTO public.family_households(owner_user_id)
SELECT owners.user_id
FROM (
  SELECT p.user_id FROM public.family_medical_profiles p
  UNION
  SELECT i.inviter_user_id FROM public.family_invitations i
) owners
ON CONFLICT (owner_user_id) DO NOTHING;

-- Une association historique incohérente bloque : pas de correction silencieuse.
DO $consistency$
BEGIN
  IF EXISTS (SELECT 1 FROM public.family_invitations i
    JOIN public.family_households h ON h.id=i.household_id
    WHERE h.owner_user_id IS DISTINCT FROM i.inviter_user_id) THEN
    RAISE EXCEPTION 'Invitation rattachée à un autre propriétaire';
  END IF;
  IF EXISTS (SELECT 1 FROM public.family_profile_households ph
    JOIN public.family_households h ON h.id=ph.household_id
    JOIN public.family_medical_profiles p ON p.id=ph.profile_id
    WHERE h.owner_user_id IS DISTINCT FROM p.user_id) THEN
    RAISE EXCEPTION 'Profil rattaché à un autre propriétaire';
  END IF;
END;
$consistency$;

UPDATE public.family_invitations i
SET household_id = COALESCE(i.household_id, h.id),
    member_role = COALESCE(i.member_role, CASE
      WHEN i.role IN ('maman', 'papa', 'autre_parent') THEN 'coparent_invite'
      ELSE 'membre_adulte'
    END)
FROM public.family_households h
WHERE h.owner_user_id = i.inviter_user_id
  AND (i.household_id IS NULL OR i.member_role IS NULL);

INSERT INTO public.family_profile_households(profile_id, household_id)
SELECT p.id, h.id
FROM public.family_medical_profiles p
JOIN public.family_households h ON h.owner_user_id = p.user_id
ON CONFLICT (profile_id) DO NOTHING;

-- Le propriétaire est administrateur du foyer ; ce rôle ne sert pas à lui donner ses droits,
-- qui restent portés par les politiques propriétaire existantes.
INSERT INTO public.family_memberships(household_id, user_id, role, status)
SELECT h.id, h.owner_user_id, 'admin_familial', 'active'
FROM public.family_households h
ON CONFLICT (household_id, user_id) DO NOTHING;

-- Transition conservatrice : les anciens accès sont recensés mais aucun droit enfant/catégorie
-- n'est fabriqué. Leur ancien accès reste inchangé jusqu'au lot 03 ; à la bascule, seuls les
-- comptes explicitement confirmés deviennent actifs. Voir la procédure de transition du rapport.
-- Conflits invitation_id : arrêter avant l'insert si un identifiant est déjà
-- rattaché à une autre relation. Plusieurs invitations d'une même relation sont
-- conservées intégralement ; seule la plus récente initialise une nouvelle adhésion.
DO $invitations$
BEGIN
  IF EXISTS (SELECT 1 FROM public.family_memberships m
    JOIN public.family_invitations i ON i.id=m.invitation_id
    WHERE m.household_id IS DISTINCT FROM i.household_id
      OR m.user_id IS DISTINCT FROM i.accepted_by) THEN
    RAISE EXCEPTION 'Conflit historique invitation_id / membre / foyer';
  END IF;
END;
$invitations$;
WITH ranked_accepted AS (
  SELECT i.*, row_number() OVER (
    PARTITION BY i.household_id, i.accepted_by
    ORDER BY i.accepted_at DESC NULLS LAST, i.created_at DESC, i.id DESC
  ) AS relation_rank
  FROM public.family_invitations i
  WHERE i.status='accepted' AND i.accepted_by IS NOT NULL AND i.household_id IS NOT NULL
)
INSERT INTO public.family_memberships(household_id, user_id, role, status, invitation_id)
SELECT i.household_id, i.accepted_by, COALESCE(i.member_role, 'membre_adulte'),
  'pending_review', i.id
FROM ranked_accepted i WHERE i.relation_rank=1
ON CONFLICT (household_id, user_id) DO NOTHING;
-- Une adhésion déjà présente n'est jamais réinitialisée ni réassociée.
-- Aucune ligne de family_permissions n'est insérée.

-- Les nouveaux profils sont rattachés au foyer de leur propriétaire, sans droit invité implicite.
DO $function_guard$
DECLARE _p pg_proc%ROWTYPE;
BEGIN
  SELECT * INTO _p FROM pg_proc WHERE oid=to_regprocedure('public.attach_family_profile_to_household()');
  IF FOUND THEN
    IF _p.proowner <> 'postgres'::regrole OR NOT _p.prosecdef
      OR _p.prosrc IS DISTINCT FROM $body$
DECLARE _household_id uuid;
BEGIN
  INSERT INTO public.family_households(owner_user_id) VALUES (NEW.user_id)
  ON CONFLICT (owner_user_id) DO NOTHING;
  SELECT id INTO _household_id FROM public.family_households WHERE owner_user_id=NEW.user_id;
  INSERT INTO public.family_memberships(household_id, user_id, role, status)
  VALUES (_household_id, NEW.user_id, 'admin_familial', 'active')
  ON CONFLICT (household_id, user_id) DO NOTHING;
  INSERT INTO public.family_profile_households(profile_id, household_id)
  VALUES (NEW.id, _household_id)
  ON CONFLICT (profile_id) DO NOTHING;
  RETURN NEW;
END;
$body$
      OR _p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, public']::text[]
      OR obj_description(_p.oid, 'pg_proc') IS DISTINCT FROM 'NANA_LOT01_V3' THEN
      RAISE EXCEPTION 'Fonction existante divergente : public.attach_family_profile_to_household()';
    END IF;
  ELSE
    EXECUTE $definition$CREATE FUNCTION public.attach_family_profile_to_household()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE _household_id uuid;
BEGIN
  INSERT INTO public.family_households(owner_user_id) VALUES (NEW.user_id)
  ON CONFLICT (owner_user_id) DO NOTHING;
  SELECT id INTO _household_id FROM public.family_households WHERE owner_user_id=NEW.user_id;
  INSERT INTO public.family_memberships(household_id, user_id, role, status)
  VALUES (_household_id, NEW.user_id, 'admin_familial', 'active')
  ON CONFLICT (household_id, user_id) DO NOTHING;
  INSERT INTO public.family_profile_households(profile_id, household_id)
  VALUES (NEW.id, _household_id)
  ON CONFLICT (profile_id) DO NOTHING;
  RETURN NEW;
END;
$$;$definition$;
    ALTER FUNCTION public.attach_family_profile_to_household() OWNER TO postgres;
    COMMENT ON FUNCTION public.attach_family_profile_to_household() IS 'NANA_LOT01_V3';
  END IF;
END;
$function_guard$;

DO $trigger_guard$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.family_medical_profiles'::regclass
    AND tgname='family_profile_attach_household') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.family_medical_profiles'::regclass
      AND tgname='family_profile_attach_household' AND tgtype=5 AND tgenabled='O'
      AND tgfoid='public.attach_family_profile_to_household()'::regprocedure
      AND tgnargs=0 AND tgqual IS NULL) THEN
      RAISE EXCEPTION 'Déclencheur existant divergent';
    END IF;
  ELSE
    CREATE TRIGGER family_profile_attach_household
      AFTER INSERT ON public.family_medical_profiles
      FOR EACH ROW EXECUTE FUNCTION public.attach_family_profile_to_household();
  END IF;
END;
$trigger_guard$;

DO $function_guard$
DECLARE _p pg_proc%ROWTYPE;
BEGIN
  SELECT * INTO _p FROM pg_proc WHERE oid=to_regprocedure('public.is_family_admin(uuid,uuid)');
  IF FOUND THEN
    IF _p.proowner <> 'postgres'::regrole OR NOT _p.prosecdef
      OR _p.prosrc IS DISTINCT FROM $body$
  SELECT _user_id = (select auth.uid()) AND (EXISTS (
    SELECT 1 FROM public.family_households h
    WHERE h.id = _household_id AND h.owner_user_id = _user_id
  ) OR EXISTS (
    SELECT 1 FROM public.family_memberships m
    WHERE m.household_id = _household_id AND m.user_id = _user_id
      AND m.role = 'admin_familial' AND m.status = 'active'
  ));
$body$
      OR _p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, public']::text[]
      OR obj_description(_p.oid, 'pg_proc') IS DISTINCT FROM 'NANA_LOT01_V3' THEN
      RAISE EXCEPTION 'Fonction existante divergente : public.is_family_admin(uuid,uuid)';
    END IF;
  ELSE
    EXECUTE $definition$CREATE FUNCTION public.is_family_admin(_household_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT _user_id = (select auth.uid()) AND (EXISTS (
    SELECT 1 FROM public.family_households h
    WHERE h.id = _household_id AND h.owner_user_id = _user_id
  ) OR EXISTS (
    SELECT 1 FROM public.family_memberships m
    WHERE m.household_id = _household_id AND m.user_id = _user_id
      AND m.role = 'admin_familial' AND m.status = 'active'
  ));
$$;$definition$;
    ALTER FUNCTION public.is_family_admin(uuid,uuid) OWNER TO postgres;
    COMMENT ON FUNCTION public.is_family_admin(uuid,uuid) IS 'NANA_LOT01_V3';
  END IF;
END;
$function_guard$;

DO $function_guard$
DECLARE _p pg_proc%ROWTYPE;
BEGIN
  SELECT * INTO _p FROM pg_proc WHERE oid=to_regprocedure('public.has_family_permission(uuid,text,text)');
  IF FOUND THEN
    IF _p.proowner <> 'postgres'::regrole OR NOT _p.prosecdef
      OR _p.prosrc IS DISTINCT FROM $body$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_profile_households ph
    JOIN public.family_memberships m ON m.household_id = ph.household_id
    JOIN public.family_permissions fp ON fp.membership_id = m.id
    WHERE ph.profile_id = _profile_id
      AND m.user_id = (select auth.uid())
      AND m.status = 'active'
      AND fp.household_id = ph.household_id
      AND fp.category = _category
      AND fp.operation = _operation
      AND fp.revoked_at IS NULL
      AND (fp.profile_id = _profile_id OR fp.profile_id IS NULL)
  );
$body$
      OR _p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, public']::text[]
      OR obj_description(_p.oid, 'pg_proc') IS DISTINCT FROM 'NANA_LOT01_V3' THEN
      RAISE EXCEPTION 'Fonction existante divergente : public.has_family_permission(uuid,text,text)';
    END IF;
  ELSE
    EXECUTE $definition$CREATE FUNCTION public.has_family_permission(
  _profile_id uuid, _category text, _operation text
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_profile_households ph
    JOIN public.family_memberships m ON m.household_id = ph.household_id
    JOIN public.family_permissions fp ON fp.membership_id = m.id
    WHERE ph.profile_id = _profile_id
      AND m.user_id = (select auth.uid())
      AND m.status = 'active'
      AND fp.household_id = ph.household_id
      AND fp.category = _category
      AND fp.operation = _operation
      AND fp.revoked_at IS NULL
      AND (fp.profile_id = _profile_id OR fp.profile_id IS NULL)
  );
$$;$definition$;
    ALTER FUNCTION public.has_family_permission(uuid,text,text) OWNER TO postgres;
    COMMENT ON FUNCTION public.has_family_permission(uuid,text,text) IS 'NANA_LOT01_V3';
  END IF;
END;
$function_guard$;

DO $function_guard$
DECLARE _p pg_proc%ROWTYPE;
BEGIN
  SELECT * INTO _p FROM pg_proc WHERE oid=to_regprocedure('public.has_family_owner_permission(uuid,text,text)');
  IF FOUND THEN
    IF _p.proowner <> 'postgres'::regrole OR NOT _p.prosecdef
      OR _p.prosrc IS DISTINCT FROM $body$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_households h
    JOIN public.family_memberships m ON m.household_id = h.id
    JOIN public.family_permissions fp ON fp.membership_id = m.id
    WHERE h.owner_user_id = _owner_user_id
      AND m.user_id = (select auth.uid())
      AND m.status = 'active'
      AND fp.household_id = h.id
      AND fp.profile_id IS NULL
      AND fp.category = _category
      AND fp.operation = _operation
      AND fp.revoked_at IS NULL
  );
$body$
      OR _p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, public']::text[]
      OR obj_description(_p.oid, 'pg_proc') IS DISTINCT FROM 'NANA_LOT01_V3' THEN
      RAISE EXCEPTION 'Fonction existante divergente : public.has_family_owner_permission(uuid,text,text)';
    END IF;
  ELSE
    EXECUTE $definition$CREATE FUNCTION public.has_family_owner_permission(
  _owner_user_id uuid, _category text, _operation text
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_households h
    JOIN public.family_memberships m ON m.household_id = h.id
    JOIN public.family_permissions fp ON fp.membership_id = m.id
    WHERE h.owner_user_id = _owner_user_id
      AND m.user_id = (select auth.uid())
      AND m.status = 'active'
      AND fp.household_id = h.id
      AND fp.profile_id IS NULL
      AND fp.category = _category
      AND fp.operation = _operation
      AND fp.revoked_at IS NULL
  );
$$;$definition$;
    ALTER FUNCTION public.has_family_owner_permission(uuid,text,text) OWNER TO postgres;
    COMMENT ON FUNCTION public.has_family_owner_permission(uuid,text,text) IS 'NANA_LOT01_V3';
  END IF;
END;
$function_guard$;

DO $function_guard$
DECLARE _p pg_proc%ROWTYPE;
BEGIN
  SELECT * INTO _p FROM pg_proc WHERE oid=to_regprocedure('public.can_family_access(uuid,uuid,text,text)');
  IF FOUND THEN
    IF _p.proowner <> 'postgres'::regrole OR NOT _p.prosecdef
      OR _p.prosrc IS DISTINCT FROM $body$
  SELECT CASE WHEN _profile_id IS NOT NULL THEN
    EXISTS (
      SELECT 1 FROM public.family_medical_profiles p
      WHERE p.id = _profile_id AND p.user_id = _owner_user_id
    ) AND public.has_family_permission(_profile_id, _category, _operation)
      AND (_operation = 'read' OR public.has_family_permission(_profile_id, _category, 'read'))
  ELSE
    public.has_family_owner_permission(_owner_user_id, _category, _operation)
      AND (_operation = 'read' OR public.has_family_owner_permission(_owner_user_id, _category, 'read'))
  END;
$body$
      OR _p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, public']::text[]
      OR obj_description(_p.oid, 'pg_proc') IS DISTINCT FROM 'NANA_LOT01_V3' THEN
      RAISE EXCEPTION 'Fonction existante divergente : public.can_family_access(uuid,uuid,text,text)';
    END IF;
  ELSE
    EXECUTE $definition$CREATE FUNCTION public.can_family_access(
  _owner_user_id uuid, _profile_id uuid, _category text, _operation text
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT CASE WHEN _profile_id IS NOT NULL THEN
    EXISTS (
      SELECT 1 FROM public.family_medical_profiles p
      WHERE p.id = _profile_id AND p.user_id = _owner_user_id
    ) AND public.has_family_permission(_profile_id, _category, _operation)
      AND (_operation = 'read' OR public.has_family_permission(_profile_id, _category, 'read'))
  ELSE
    public.has_family_owner_permission(_owner_user_id, _category, _operation)
      AND (_operation = 'read' OR public.has_family_owner_permission(_owner_user_id, _category, 'read'))
  END;
$$;$definition$;
    ALTER FUNCTION public.can_family_access(uuid,uuid,text,text) OWNER TO postgres;
    COMMENT ON FUNCTION public.can_family_access(uuid,uuid,text,text) IS 'NANA_LOT01_V3';
  END IF;
END;
$function_guard$;

REVOKE ALL ON FUNCTION public.attach_family_profile_to_household()
  FROM PUBLIC, anon, authenticated, service_role;
-- Le déclencheur ne nécessite pas de droit EXECUTE client au moment de l'insert.
REVOKE EXECUTE ON FUNCTION public.is_family_admin(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_family_permission(uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_family_owner_permission(uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_family_access(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_family_admin(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_family_permission(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_family_owner_permission(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_family_access(uuid, uuid, text, text) TO authenticated, service_role;

REVOKE ALL ON public.family_households, public.family_memberships,
  public.family_profile_households, public.family_permissions,
  public.family_permission_audit FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.family_permission_audit_id_seq FROM PUBLIC, anon, authenticated;
ALTER TABLE public.family_households OWNER TO postgres;
ALTER TABLE public.family_memberships OWNER TO postgres;
ALTER TABLE public.family_profile_households OWNER TO postgres;
ALTER TABLE public.family_permissions OWNER TO postgres;
ALTER TABLE public.family_permission_audit OWNER TO postgres;
GRANT SELECT ON public.family_households, public.family_memberships,
  public.family_profile_households, public.family_permissions,
  public.family_permission_audit TO authenticated;
GRANT ALL ON public.family_households, public.family_memberships,
  public.family_profile_households, public.family_permissions,
  public.family_permission_audit TO service_role;
GRANT SELECT, USAGE ON SEQUENCE public.family_permission_audit_id_seq TO service_role;

ALTER TABLE public.family_households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_profile_households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_permission_audit ENABLE ROW LEVEL SECURITY;

DO $policy_guard$
DECLARE _oid oid; _mark text; _expression text;
BEGIN
  SELECT oid, obj_description(oid, 'pg_policy'), pg_get_expr(polqual, polrelid)
  INTO _oid, _mark, _expression FROM pg_policy
  WHERE polrelid='public.family_households'::regclass AND polname='Family household member read';
  IF FOUND THEN
    IF _mark IS DISTINCT FROM 'NANA_LOT01_V3:' || md5(_expression)
      OR NOT EXISTS (SELECT 1 FROM pg_policy WHERE oid=_oid AND polcmd='r'
        AND polpermissive AND polroles=ARRAY['authenticated'::regrole::oid]
        AND polwithcheck IS NULL) THEN
      RAISE EXCEPTION 'Politique nouvelle divergente : Family household member read';
    END IF;
  ELSE
    EXECUTE $definition$CREATE POLICY "Family household member read" ON public.family_households
FOR SELECT TO authenticated USING (
  owner_user_id = (select auth.uid()) OR EXISTS (
    SELECT 1 FROM public.family_memberships m
    WHERE m.household_id = family_households.id
      AND m.user_id = (select auth.uid()) AND m.status = 'active'
  )
);$definition$;
    SELECT pg_get_expr(polqual, polrelid) INTO _expression FROM pg_policy
    WHERE polrelid='public.family_households'::regclass AND polname='Family household member read';
    EXECUTE format('COMMENT ON POLICY %I ON public.%I IS %L',
      'Family household member read', 'family_households', 'NANA_LOT01_V3:' || md5(_expression));
  END IF;
END;
$policy_guard$;

DO $policy_guard$
DECLARE _oid oid; _mark text; _expression text;
BEGIN
  SELECT oid, obj_description(oid, 'pg_policy'), pg_get_expr(polqual, polrelid)
  INTO _oid, _mark, _expression FROM pg_policy
  WHERE polrelid='public.family_memberships'::regclass AND polname='Family membership self or admin read';
  IF FOUND THEN
    IF _mark IS DISTINCT FROM 'NANA_LOT01_V3:' || md5(_expression)
      OR NOT EXISTS (SELECT 1 FROM pg_policy WHERE oid=_oid AND polcmd='r'
        AND polpermissive AND polroles=ARRAY['authenticated'::regrole::oid]
        AND polwithcheck IS NULL) THEN
      RAISE EXCEPTION 'Politique nouvelle divergente : Family membership self or admin read';
    END IF;
  ELSE
    EXECUTE $definition$CREATE POLICY "Family membership self or admin read" ON public.family_memberships
FOR SELECT TO authenticated USING (
  (user_id = (select auth.uid()) AND status = 'active')
  OR public.is_family_admin(household_id, (select auth.uid()))
);$definition$;
    SELECT pg_get_expr(polqual, polrelid) INTO _expression FROM pg_policy
    WHERE polrelid='public.family_memberships'::regclass AND polname='Family membership self or admin read';
    EXECUTE format('COMMENT ON POLICY %I ON public.%I IS %L',
      'Family membership self or admin read', 'family_memberships', 'NANA_LOT01_V3:' || md5(_expression));
  END IF;
END;
$policy_guard$;

DO $policy_guard$
DECLARE _oid oid; _mark text; _expression text;
BEGIN
  SELECT oid, obj_description(oid, 'pg_policy'), pg_get_expr(polqual, polrelid)
  INTO _oid, _mark, _expression FROM pg_policy
  WHERE polrelid='public.family_profile_households'::regclass AND polname='Family profile mapping admin read';
  IF FOUND THEN
    IF _mark IS DISTINCT FROM 'NANA_LOT01_V3:' || md5(_expression)
      OR NOT EXISTS (SELECT 1 FROM pg_policy WHERE oid=_oid AND polcmd='r'
        AND polpermissive AND polroles=ARRAY['authenticated'::regrole::oid]
        AND polwithcheck IS NULL) THEN
      RAISE EXCEPTION 'Politique nouvelle divergente : Family profile mapping admin read';
    END IF;
  ELSE
    EXECUTE $definition$CREATE POLICY "Family profile mapping admin read" ON public.family_profile_households
FOR SELECT TO authenticated USING (
  public.is_family_admin(household_id, (select auth.uid()))
);$definition$;
    SELECT pg_get_expr(polqual, polrelid) INTO _expression FROM pg_policy
    WHERE polrelid='public.family_profile_households'::regclass AND polname='Family profile mapping admin read';
    EXECUTE format('COMMENT ON POLICY %I ON public.%I IS %L',
      'Family profile mapping admin read', 'family_profile_households', 'NANA_LOT01_V3:' || md5(_expression));
  END IF;
END;
$policy_guard$;

DO $policy_guard$
DECLARE _oid oid; _mark text; _expression text;
BEGIN
  SELECT oid, obj_description(oid, 'pg_policy'), pg_get_expr(polqual, polrelid)
  INTO _oid, _mark, _expression FROM pg_policy
  WHERE polrelid='public.family_permissions'::regclass AND polname='Family permission self or admin read';
  IF FOUND THEN
    IF _mark IS DISTINCT FROM 'NANA_LOT01_V3:' || md5(_expression)
      OR NOT EXISTS (SELECT 1 FROM pg_policy WHERE oid=_oid AND polcmd='r'
        AND polpermissive AND polroles=ARRAY['authenticated'::regrole::oid]
        AND polwithcheck IS NULL) THEN
      RAISE EXCEPTION 'Politique nouvelle divergente : Family permission self or admin read';
    END IF;
  ELSE
    EXECUTE $definition$CREATE POLICY "Family permission self or admin read" ON public.family_permissions
FOR SELECT TO authenticated USING (
  public.is_family_admin(household_id, (select auth.uid())) OR EXISTS (
    SELECT 1 FROM public.family_memberships m
    WHERE m.id = membership_id AND m.user_id = (select auth.uid()) AND m.status = 'active'
  )
);$definition$;
    SELECT pg_get_expr(polqual, polrelid) INTO _expression FROM pg_policy
    WHERE polrelid='public.family_permissions'::regclass AND polname='Family permission self or admin read';
    EXECUTE format('COMMENT ON POLICY %I ON public.%I IS %L',
      'Family permission self or admin read', 'family_permissions', 'NANA_LOT01_V3:' || md5(_expression));
  END IF;
END;
$policy_guard$;

DO $policy_guard$
DECLARE _oid oid; _mark text; _expression text;
BEGIN
  SELECT oid, obj_description(oid, 'pg_policy'), pg_get_expr(polqual, polrelid)
  INTO _oid, _mark, _expression FROM pg_policy
  WHERE polrelid='public.family_permission_audit'::regclass AND polname='Family audit admin read';
  IF FOUND THEN
    IF _mark IS DISTINCT FROM 'NANA_LOT01_V3:' || md5(_expression)
      OR NOT EXISTS (SELECT 1 FROM pg_policy WHERE oid=_oid AND polcmd='r'
        AND polpermissive AND polroles=ARRAY['authenticated'::regrole::oid]
        AND polwithcheck IS NULL) THEN
      RAISE EXCEPTION 'Politique nouvelle divergente : Family audit admin read';
    END IF;
  ELSE
    EXECUTE $definition$CREATE POLICY "Family audit admin read" ON public.family_permission_audit
FOR SELECT TO authenticated
USING (public.is_family_admin(household_id, (select auth.uid())));$definition$;
    SELECT pg_get_expr(polqual, polrelid) INTO _expression FROM pg_policy
    WHERE polrelid='public.family_permission_audit'::regclass AND polname='Family audit admin read';
    EXECUTE format('COMMENT ON POLICY %I ON public.%I IS %L',
      'Family audit admin read', 'family_permission_audit', 'NANA_LOT01_V3:' || md5(_expression));
  END IF;
END;
$policy_guard$;

-- Contrôles bloquants : aucune politique supplémentaire ni droit client de mutation.
DO $final$
DECLARE _table text; _signature text; _r text;
BEGIN
  FOREACH _table IN ARRAY ARRAY['family_households','family_memberships',
    'family_profile_households','family_permissions','family_permission_audit'] LOOP
    IF (SELECT count(*) FROM pg_policy WHERE polrelid=to_regclass('public.'||_table)) <> 1
      OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid=to_regclass('public.'||_table)) THEN
      RAISE EXCEPTION 'RLS ou politiques nouvelles inattendues : %', _table;
    END IF;
    FOREACH _r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF has_table_privilege(_r, 'public.'||_table, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
        OR (_r='anon' AND has_table_privilege(_r, 'public.'||_table, 'SELECT')) THEN
        RAISE EXCEPTION 'Privilège client direct ou hérité excessif : % / %', _r, _table;
      END IF;
    END LOOP;
    IF NOT has_table_privilege('authenticated', 'public.'||_table, 'SELECT')
      OR NOT has_table_privilege('postgres', 'public.'||_table, 'SELECT') THEN
      RAISE EXCEPTION 'Privilège SELECT requis absent : %', _table;
    END IF;
  END LOOP;
  FOREACH _signature IN ARRAY ARRAY[
    'public.is_family_admin(uuid,uuid)', 'public.has_family_permission(uuid,text,text)',
    'public.has_family_owner_permission(uuid,text,text)',
    'public.can_family_access(uuid,uuid,text,text)'
  ] LOOP
    IF has_function_privilege('anon', _signature, 'EXECUTE')
      OR NOT has_function_privilege('authenticated', _signature, 'EXECUTE')
      OR NOT has_function_privilege('service_role', _signature, 'EXECUTE') THEN
      RAISE EXCEPTION 'Droit EXECUTE inattendu : %', _signature;
    END IF;
  END LOOP;
  IF has_function_privilege('anon', 'public.attach_family_profile_to_household()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.attach_family_profile_to_household()', 'EXECUTE')
    OR NOT has_table_privilege('postgres','public.family_households','INSERT')
    OR NOT has_table_privilege('postgres','public.family_memberships','INSERT')
    OR NOT has_table_privilege('postgres','public.family_profile_households','INSERT') THEN
    RAISE EXCEPTION 'Privilèges du déclencheur non conformes';
  END IF;
END;
$final$;
-- Empreinte de structure pour distinguer réexécution et divergence de schéma.
DO $mark$
DECLARE _name text; _oid oid; _fingerprint text;
BEGIN
  FOREACH _name IN ARRAY ARRAY['family_households','family_memberships',
    'family_profile_households','family_permissions','family_permission_audit'] LOOP
    _oid := to_regclass('public.' || _name);
    SELECT md5(jsonb_build_object(
      'columns', (SELECT jsonb_agg(jsonb_build_array(a.attname, a.atttypid, a.atttypmod,
        a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin,d.adrelid)) ORDER BY a.attnum)
        FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
        WHERE a.attrelid=_oid AND a.attnum>0 AND NOT a.attisdropped),
      'constraints', (SELECT jsonb_agg(jsonb_build_array(conname,pg_get_constraintdef(oid),convalidated)
        ORDER BY conname) FROM pg_constraint WHERE conrelid=_oid),
      'indexes', (SELECT jsonb_agg(jsonb_build_array(pg_get_indexdef(indexrelid),indisvalid)
        ORDER BY indexrelid::regclass::text) FROM pg_index WHERE indrelid=_oid)
    )::text) INTO _fingerprint;
    EXECUTE format('COMMENT ON TABLE public.%I IS %L', _name,
      'NANA_LOT01_V3:' || _fingerprint);
  END LOOP;
END;
$mark$;

