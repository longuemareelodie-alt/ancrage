-- NANÃH — PROPOSITION V2 NON APPLIQUÉE — 28/12/2026
-- Aucune autorisation d'exécution. Testée uniquement sur une base jetable.
-- Remplace nanah-moments-01-proposition.sql, qui ne doit plus être utilisé.
--
-- Une seule instruction DO : tout réussit, ou rien n'est créé.
-- Aucun BEGIN/COMMIT : l'outil de migration gère déjà la transaction.
-- Aucune ligne existante de user_badges n'est modifiée ni supprimée.
--
-- À LIVRER APRÈS la migration, jamais avant : l'application devra envoyer
-- emotion_checkins.device_timezone. Avant que la colonne existe, l'envoyer
-- ferait échouer l'enregistrement d'un ressenti.

DO $migration$
DECLARE
  _moment_keys constant text[] := ARRAY[
    'first_breath','first_journal','first_emotion','week_emotions','first_routine',
    'ten_routines','first_child','first_pdf','first_appointment','first_goal'];
  _functions constant text[] := ARRAY[
    '_valid_timezone','_normalize_moment_timezone','_record_gentle_moments',
    'sync_gentle_moments','_capture_gentle_moment','_purge_gentle_moments',
    '_protect_moment_owner'];
  _old_ids uuid[];
  _old_print text;
  _uid uuid;
BEGIN
  SET LOCAL lock_timeout = '5s';

  ---------------------------------------------------------------------------
  -- 1. Contrôles préalables : le moindre écart arrête tout.
  ---------------------------------------------------------------------------
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Arrêt : rôle inattendu %, rien n''est modifié', current_user;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c WHERE c.oid = 'public.user_badges'::regclass
      AND pg_get_userbyid(c.relowner) = 'postgres'
      AND c.relrowsecurity AND NOT c.relforcerowsecurity
  ) THEN
    RAISE EXCEPTION 'Arrêt : propriétaire ou protection de user_badges inattendus';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'public.user_badges'::regclass
      AND contype = 'u' AND pg_get_constraintdef(oid) = 'UNIQUE (user_id, badge_key)'
  ) THEN
    RAISE EXCEPTION 'Arrêt : unicité compte/clé absente';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace = 'public'::regnamespace
               AND proname = ANY(_functions))
     OR EXISTS (SELECT 1 FROM pg_trigger WHERE NOT tgisinternal
               AND tgname LIKE 'gentle\_moments\_%')
     OR EXISTS (SELECT 1 FROM pg_attribute
               WHERE attrelid = 'public.emotion_checkins'::regclass
                 AND attname = 'device_timezone' AND NOT attisdropped)
     OR to_regclass('public.emotion_checkins_user_created_idx') IS NOT NULL
     OR to_regclass('public.personal_goals_user_idx') IS NOT NULL
  THEN
    RAISE EXCEPTION 'Arrêt : un des objets existe déjà, rien n''est modifié';
  END IF;

  -- Empreinte des anciens badges ; aucune écriture concurrente pendant l'opération.
  LOCK TABLE public.user_badges IN SHARE ROW EXCLUSIVE MODE;
  SELECT coalesce(array_agg(id), '{}'),
         md5(coalesce(string_agg(concat_ws('|', id, user_id, badge_key, earned_at), ',' ORDER BY id), ''))
    INTO _old_ids, _old_print FROM public.user_badges;

  ---------------------------------------------------------------------------
  -- 2. Fuseau déclaré par l'appareil, enregistré avec chaque ressenti.
  --    Facultatif, sans valeur par défaut : les anciens restent vides.
  ---------------------------------------------------------------------------
  ALTER TABLE public.emotion_checkins ADD COLUMN device_timezone text;
  CREATE INDEX emotion_checkins_user_created_idx ON public.emotion_checkins (user_id, created_at);
  CREATE INDEX personal_goals_user_idx ON public.personal_goals (user_id);

  CREATE FUNCTION public._valid_timezone(_tz text)
  RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
  BEGIN
    -- Nom de type Région/Ville (ou UTC) : ni abréviation, ni décalage inventé.
    IF _tz IS NULL OR _tz !~ '^(UTC|Etc/GMT([+-][0-9]{1,2})?|[A-Za-z_]+(/[A-Za-z_-]+){1,2})$' THEN
      RETURN false;
    END IF;
    PERFORM now() AT TIME ZONE _tz;
    RETURN true;
  EXCEPTION WHEN invalid_parameter_value THEN
    RETURN false;
  END;
  $fn$;

  CREATE FUNCTION public._normalize_moment_timezone()
  RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
  BEGIN
    -- Une valeur inconnue devient vide : le ressenti est toujours enregistré.
    IF NOT public._valid_timezone(NEW.device_timezone) THEN NEW.device_timezone := NULL; END IF;
    RETURN NEW;
  END;
  $fn$;

  ---------------------------------------------------------------------------
  -- 3. Calcul additif des moments d'un compte.
  ---------------------------------------------------------------------------
  CREATE FUNCTION public._record_gentle_moments(_uid uuid, _timezone text DEFAULT NULL)
  RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
  DECLARE
    _keys text[] := ARRAY[]::text[];
    _count integer := 0;
    _zone text;
    _ts timestamptz;
    _last timestamptz;
  BEGIN
    IF _uid IS NULL THEN RETURN; END IF;
    -- Ne rien recréer après suppression du profil ; attendre une suppression en cours.
    PERFORM 1 FROM public.profiles p WHERE p.user_id = _uid FOR KEY SHARE;
    IF NOT FOUND THEN RETURN; END IF;

    IF EXISTS (SELECT 1 FROM public.private_journal_entries WHERE user_id = _uid) THEN
      _keys := array_append(_keys, 'first_journal');
    END IF;
    IF EXISTS (SELECT 1 FROM public.emotion_checkins WHERE user_id = _uid) THEN
      _keys := array_append(_keys, 'first_emotion');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.user_badges
                   WHERE user_id = _uid AND badge_key = 'week_emotions') THEN
      -- Chaque ressenti compte dans SON fuseau. Les anciens, sans fuseau, prennent
      -- celui transmis par l'appareil, sinon le dernier réellement enregistré.
      _zone := coalesce(_timezone, (
        SELECT device_timezone FROM public.emotion_checkins
        WHERE user_id = _uid AND device_timezone IS NOT NULL
        ORDER BY created_at DESC, id DESC LIMIT 1));
      IF _zone IS NOT NULL THEN
        SELECT count(*) INTO _count FROM (
          SELECT DISTINCT (e.created_at AT TIME ZONE coalesce(e.device_timezone, _zone))::date
          FROM public.emotion_checkins e WHERE e.user_id = _uid LIMIT 7
        ) days;
      END IF;
      -- Preuve sans aucun fuseau : deux instants séparés de plus de 26 h ne peuvent
      -- pas tomber le même jour local. Sept instants ainsi espacés = sept jours partout.
      IF _count < 7 THEN
        _count := 0;
        FOR _ts IN SELECT created_at FROM public.emotion_checkins
                   WHERE user_id = _uid ORDER BY created_at LOOP
          IF _last IS NULL OR extract(epoch FROM _ts - _last) > 93600 THEN
            _count := _count + 1;
            _last := _ts;
            EXIT WHEN _count >= 7;
          END IF;
        END LOOP;
      END IF;
      IF _count >= 7 THEN _keys := array_append(_keys, 'week_emotions'); END IF;
    END IF;

    SELECT count(*) INTO _count FROM (
      SELECT 1 FROM public.autonomy_supports WHERE user_id = _uid LIMIT 10
    ) supports;
    IF _count > 0 THEN _keys := array_append(_keys, 'first_routine'); END IF;
    IF _count >= 10 THEN _keys := array_append(_keys, 'ten_routines'); END IF;
    IF EXISTS (SELECT 1 FROM public.family_medical_profiles WHERE user_id = _uid) THEN
      _keys := array_append(_keys, 'first_child');
    END IF;
    IF EXISTS (SELECT 1 FROM public.appointments WHERE user_id = _uid) THEN
      _keys := array_append(_keys, 'first_appointment');
    END IF;
    IF EXISTS (SELECT 1 FROM public.personal_goals
               WHERE user_id = _uid AND kind = 'objectif' AND done = true) THEN
      _keys := array_append(_keys, 'first_goal');
    END IF;

    INSERT INTO public.user_badges (user_id, badge_key)
    SELECT _uid, k FROM unnest(_keys) AS items(k)
    ON CONFLICT (user_id, badge_key) DO NOTHING;
  END;
  $fn$;

  CREATE FUNCTION public.sync_gentle_moments(_timezone text)
  RETURNS TABLE (badge_key text, earned_at timestamptz)
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
  DECLARE _uid uuid := auth.uid();
  BEGIN
    IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000'; END IF;
    IF NOT public._valid_timezone(_timezone) THEN
      RAISE EXCEPTION 'Invalid timezone' USING ERRCODE = '22023';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('gentle_moments:' || _uid::text, 0));
    PERFORM public._record_gentle_moments(_uid, _timezone);
    RETURN QUERY SELECT b.badge_key, b.earned_at FROM public.user_badges b
      WHERE b.user_id = _uid AND b.badge_key = ANY(ARRAY[
        'first_breath','first_journal','first_emotion','week_emotions','first_routine',
        'ten_routines','first_child','first_pdf','first_appointment','first_goal']::text[])
      ORDER BY b.earned_at, b.badge_key;
  END;
  $fn$;

  CREATE FUNCTION public._capture_gentle_moment()
  RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
  DECLARE _uid uuid;
  BEGIN
    -- BEFORE : l'ancienne source existe encore. AFTER : la nouvelle est visible.
    IF TG_WHEN = 'BEFORE' THEN _uid := OLD.user_id; ELSE _uid := NEW.user_id; END IF;
    -- Un compte à la fois : deux créations simultanées ne peuvent plus manquer un seuil.
    PERFORM pg_advisory_xact_lock(hashtextextended('gentle_moments:' || _uid::text, 0));
    PERFORM public._record_gentle_moments(_uid, NULL);
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END;
  $fn$;

  CREATE FUNCTION public._purge_gentle_moments()
  RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
  BEGIN
    DELETE FROM public.user_badges b WHERE b.user_id = OLD.user_id
      AND b.badge_key = ANY(ARRAY[
        'first_breath','first_journal','first_emotion','week_emotions','first_routine',
        'ten_routines','first_child','first_pdf','first_appointment','first_goal']::text[]);
    RETURN OLD;
  END;
  $fn$;

  -- Un moment ne change jamais de compte, de nature ni de date, même côté serveur.
  CREATE FUNCTION public._protect_moment_owner()
  RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
  DECLARE _keys constant text[] := ARRAY[
    'first_breath','first_journal','first_emotion','week_emotions','first_routine',
    'ten_routines','first_child','first_pdf','first_appointment','first_goal'];
  BEGIN
    IF (OLD.badge_key = ANY(_keys) OR NEW.badge_key = ANY(_keys))
       AND (NEW.user_id, NEW.badge_key, NEW.earned_at)
           IS DISTINCT FROM (OLD.user_id, OLD.badge_key, OLD.earned_at) THEN
      RAISE EXCEPTION 'Un moment enregistré est immuable' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END;
  $fn$;

  ---------------------------------------------------------------------------
  -- 4. Droits d'exécution : seul sync est appelable, par un compte connecté.
  ---------------------------------------------------------------------------
  REVOKE ALL ON FUNCTION
    public._valid_timezone(text), public._normalize_moment_timezone(),
    public._record_gentle_moments(uuid, text), public._capture_gentle_moment(),
    public._purge_gentle_moments(), public._protect_moment_owner()
    FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.sync_gentle_moments(text) FROM PUBLIC, anon, service_role;
  GRANT EXECUTE ON FUNCTION public.sync_gentle_moments(text) TO authenticated;

  ---------------------------------------------------------------------------
  -- 5. Déclencheurs.
  ---------------------------------------------------------------------------
  CREATE TRIGGER gentle_moments_timezone BEFORE INSERT OR UPDATE OF device_timezone
    ON public.emotion_checkins FOR EACH ROW EXECUTE FUNCTION public._normalize_moment_timezone();

  CREATE TRIGGER gentle_moments_before_change BEFORE DELETE OR UPDATE OF user_id
    ON public.private_journal_entries FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_after_change AFTER INSERT OR UPDATE OF user_id
    ON public.private_journal_entries FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_before_change BEFORE DELETE OR UPDATE OF user_id, created_at, device_timezone
    ON public.emotion_checkins FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_after_change AFTER INSERT OR UPDATE OF user_id, created_at, device_timezone
    ON public.emotion_checkins FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_before_change BEFORE DELETE OR UPDATE OF user_id
    ON public.autonomy_supports FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_after_change AFTER INSERT OR UPDATE OF user_id
    ON public.autonomy_supports FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_before_change BEFORE DELETE OR UPDATE OF user_id
    ON public.family_medical_profiles FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_after_change AFTER INSERT OR UPDATE OF user_id
    ON public.family_medical_profiles FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_before_change BEFORE DELETE OR UPDATE OF user_id
    ON public.appointments FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_after_change AFTER INSERT OR UPDATE OF user_id
    ON public.appointments FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_before_change BEFORE DELETE OR UPDATE OF user_id, kind, done
    ON public.personal_goals FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();
  CREATE TRIGGER gentle_moments_after_change AFTER INSERT OR UPDATE OF user_id, kind, done
    ON public.personal_goals FOR EACH ROW EXECUTE FUNCTION public._capture_gentle_moment();

  CREATE TRIGGER gentle_moments_profile_cleanup AFTER DELETE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public._purge_gentle_moments();
  CREATE TRIGGER gentle_moments_owner_lock BEFORE UPDATE ON public.user_badges
    FOR EACH ROW EXECUTE FUNCTION public._protect_moment_owner();

  ---------------------------------------------------------------------------
  -- 6. Reprise additive depuis les sources présentes (sans fuseau inventé).
  ---------------------------------------------------------------------------
  FOR _uid IN SELECT p.user_id FROM public.profiles p LOOP
    PERFORM public._record_gentle_moments(_uid, NULL);
  END LOOP;

  ---------------------------------------------------------------------------
  -- 7. Contrôles finaux : un seul échec annule la totalité.
  ---------------------------------------------------------------------------
  IF (SELECT count(*) FROM public.user_badges WHERE id = ANY(_old_ids)) <> cardinality(_old_ids)
     OR (SELECT md5(coalesce(string_agg(concat_ws('|', id, user_id, badge_key, earned_at), ',' ORDER BY id), ''))
         FROM public.user_badges WHERE id = ANY(_old_ids)) <> _old_print THEN
    RAISE EXCEPTION 'Arrêt : un ancien badge a changé';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_badges
             WHERE NOT (id = ANY(_old_ids)) AND NOT (badge_key = ANY(_moment_keys))) THEN
    RAISE EXCEPTION 'Arrêt : clé inattendue';
  END IF;
  IF (SELECT count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace
        AND proname = ANY(_functions) AND prosecdef
        AND pg_get_userbyid(proowner) = 'postgres'
        AND proconfig @> ARRAY['search_path=public, pg_temp']) <> cardinality(_functions) THEN
    RAISE EXCEPTION 'Arrêt : propriétaire ou configuration des fonctions inattendus';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
        AND p.proname = ANY(_functions)
        AND (has_function_privilege('anon', p.oid, 'EXECUTE')
          OR has_function_privilege('service_role', p.oid, 'EXECUTE')
          OR has_function_privilege('authenticated', p.oid, 'EXECUTE')
             IS DISTINCT FROM (p.proname = 'sync_gentle_moments'))) THEN
    RAISE EXCEPTION 'Arrêt : droits d''exécution inattendus';
  END IF;
  IF (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal
        AND tgname LIKE 'gentle\_moments\_%') <> 15 THEN
    RAISE EXCEPTION 'Arrêt : déclencheurs incomplets';
  END IF;
END;
$migration$;
