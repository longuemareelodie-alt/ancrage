-- 1) Exercices émotionnels réservés : lus depuis la base au lieu d'être livrés dans l'appli.
CREATE TABLE public.emotion_locked_steps (
  copy_key text NOT NULL,
  variant text NOT NULL,
  steps jsonb NOT NULL,
  PRIMARY KEY (copy_key, variant)
);
REVOKE ALL ON public.emotion_locked_steps FROM anon, authenticated;
GRANT SELECT ON public.emotion_locked_steps TO authenticated;
GRANT ALL ON public.emotion_locked_steps TO service_role;
ALTER TABLE public.emotion_locked_steps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Paid accounts read extra steps" ON public.emotion_locked_steps
  FOR SELECT TO authenticated USING ((select public.has_paid_access()));
INSERT INTO public.emotion_locked_steps (copy_key, variant, steps) VALUES
('panique','texte','["Pose une main sur ton cœur", "Inspire lentement", "Expire plus longtemps"]'::jsonb),
('panique_maman','texte','["Inspire 4 secondes par le nez, doucement", "Expire 6 secondes par la bouche, comme si tu soufflais sur une bougie", "Recommence 3 fois — tu n''as rien d''autre à gérer pendant ces 30 secondes"]'::jsonb),
('panique_papa','texte','["Pose une main à plat sur le sternum", "Inspire 4 secondes par le nez", "Expire 6 secondes par la bouche, mâchoire relâchée"]'::jsonb),
('hypervigilance','texte','["Touche un objet", "Relâche tes épaules", "Respire lentement"]'::jsonb),
('hypervigilance_maman','texte','["Touche une matière douce (un pull, un coussin, ta peau)", "Décolle tes épaules de tes oreilles, juste un peu", "Pose une main sur ton ventre et laisse-le se détendre"]'::jsonb),
('hypervigilance_papa','texte','["Empoigne un objet ferme (mug, clé, volant)", "Décolle les épaules des oreilles, lentement", "Respire bas dans le ventre, sans forcer"]'::jsonb),
('rumination','texte','["Dis « stop » intérieurement"]'::jsonb),
('rumination_maman','texte','["Dis-toi tout bas : « ça suffit, je ne suis pas une mauvaise mère pour ça »"]'::jsonb),
('rumination_papa','texte','["Dis-toi intérieurement : « pas maintenant, je m''en occupe plus tard »"]'::jsonb),
('explosion','texte','["Appuie tes pieds", "Respire profondément"]'::jsonb),
('explosion_maman','texte','["Pose tes deux pieds bien à plat, sens le sol qui te porte", "Respire profondément, sans te juger pendant l''inspiration"]'::jsonb),
('explosion_papa','texte','["Plante les pieds dans le sol, pousse comme si tu voulais le décoller", "Inspire court, expire long et bruyant"]'::jsonb),
('vide','texte','["Bois de l''eau", "Respire"]'::jsonb),
('epuisee','texte','["Ferme les yeux", "Relâche chaque muscle", "Reste 1 minute"]'::jsonb),
('calme','texte','["Souris légèrement", "Savoure ce moment"]'::jsonb),
('apaisee','texte','["Expire avec gratitude", "Reste dans ce moment"]'::jsonb),
('fiere','texte','["Dis « bravo »", "Célèbre en silence"]'::jsonb),
('anxieuse','texte','["Répète 5 fois", "Pose tes pieds au sol", "Sens le contact"]'::jsonb),
('oppressee','texte','["Respire profondément 5 fois", "Relâche les épaules"]'::jsonb),
('submergee','texte','["Respire lentement", "Ferme les yeux 30 secondes"]'::jsonb),
('triste','texte','["Respire", "Laisse l''émotion passer"]'::jsonb),
('colere','texte','["Répète 5 fois", "Expire longuement"]'::jsonb),
('perdue','texte','["Écris une seule pensée", "Pose le téléphone"]'::jsonb),
('surmenage','texte','["Respire 5 fois", "Ferme les yeux"]'::jsonb),
('survie','texte','["Répète 4 fois", "Relâche tout ton corps"]'::jsonb),
('stable','texte','["Dis « je suis là »", "Reste un instant"]'::jsonb),
('mieux','texte','["Note ce progrès", "Souris"]'::jsonb),
('soulagee','texte','["Recommence", "Respire profondément"]'::jsonb),
('claire','texte','["Respire", "Ancre cette clarté"]'::jsonb),
('securite','texte','["Profite", "Reste ici un instant"]'::jsonb),
('connectee','texte','["Reste avec cette sensation", "Respire"]'::jsonb),
('presente','texte','["Respire", "Savoure l''instant"]'::jsonb),
('panique_school','texte','["Pose une main sur ton ventre, l''autre sur le plan de travail", "Inspire 4 secondes par le nez, sans bouger", "Expire 6 secondes par la bouche — l''école attendra 30 secondes"]'::jsonb),
('hypervigilance_school','texte','["Touche un objet stable — la table, ta tasse", "Relâche les épaules d''un cran (juste un cran)", "Une longue expiration — la liste tient toute seule pendant ce temps"]'::jsonb),
('rumination_school','texte','["Range-la dans une case mentale : « j''y reviens ce soir, pas maintenant »", "Reviens à un geste concret du présent — clé, volant, café", "Inspire courte, expire longue, deux fois"]'::jsonb),
('explosion_school','texte','["Plante tes pieds dans le sol, sens le poids", "Une longue expiration par la bouche, mâchoire relâchée", "Reviens vers l''enfant et nomme : « j''ai crié, je redescends » — pas besoin d''autre chose"]'::jsonb),
('panique_work','texte','["Pose une main à plat sur le sternum, sens le contact", "Inspire 4 secondes par le nez, sans bouger les épaules", "Expire 6 secondes par la bouche — la réunion attendra 30 secondes"]'::jsonb),
('hypervigilance_work','texte','["Touche un objet stable — la table, ton mug", "Relâche les épaules d''un cran, juste un cran", "Une longue expiration — l''agenda tient tout seul pendant ce temps"]'::jsonb),
('rumination_work','texte','["Range-la dans une case mentale : « j''y reviens à la réunion, pas avant »", "Reviens à un geste concret : clé, volant, café", "Inspire courte, expire longue, deux fois"]'::jsonb),
('explosion_work','texte','["Plante tes pieds dans le sol, sens le poids", "Une longue expiration par la bouche, mâchoire relâchée", "Reprends ton mug et bois une gorgée — pas besoin d''autre chose maintenant"]'::jsonb),
('panique','breathing','[{"text": "Pose une main sur ton cœur", "hint": "Crée un repère tactile pour suivre ton souffle."}, {"text": "Répète le cycle 5 fois", "hint": "La répétition stabilise le système nerveux."}, {"text": "Allonge encore l''expiration", "hint": "Plus l''expiration est longue, plus l''alarme baisse."}]'::jsonb),
('panique','sensory','[{"text": "Touche une surface froide", "hint": "Le froid réveille les capteurs et ramène ici."}, {"text": "Sens tes pieds dans tes chaussures", "hint": "Ancre ton corps dans le sol, pas dans la tête."}, {"text": "Écoute le son le plus lointain", "hint": "Élargir l''attention dilue la peur centrée."}]'::jsonb),
('hypervigilance','breathing','[{"text": "Relâche les épaules à chaque expiration", "hint": "Synchronise détente musculaire et souffle."}, {"text": "Pose une main sur le ventre", "hint": "Vérifie que tu respires bas, pas dans la poitrine."}, {"text": "Continue 1 minute", "hint": "Donne au corps le temps de redescendre."}]'::jsonb),
('hypervigilance','sensory','[{"text": "Touche un objet et décris sa texture", "hint": "Le toucher détourné apaise la veille interne."}, {"text": "Sens la température de l''air", "hint": "Une sensation neutre recadre le système."}, {"text": "Pose les pieds bien à plat", "hint": "Le contact au sol envoie un signal de stabilité."}]'::jsonb),
('rumination','breathing','[{"text": "À chaque expiration, dis « stop »", "hint": "Un mot-ancre interrompt le scénario mental."}, {"text": "Recommence 4 fois", "hint": "La répétition recâble l''attention sur le souffle."}, {"text": "Reviens à ta respiration dès qu''une pensée passe", "hint": "Pas besoin de chasser, juste revenir."}]'::jsonb),
('rumination','sensory','[{"text": "Touche un objet proche", "hint": "Le toucher concret coupe l''abstraction."}, {"text": "Nomme 3 sensations dans ton corps", "hint": "Sortir de la tête, revenir dans le corps."}, {"text": "Reviens au point fixe", "hint": "Boucle sensorielle qui remplace la boucle mentale."}]'::jsonb),
('explosion','breathing','[{"text": "Répète 5 fois", "hint": "Plusieurs cycles pour faire baisser la pression."}, {"text": "Allonge l''expiration à chaque cycle", "hint": "Plus c''est long, plus le système se calme."}, {"text": "Pose une main sur le ventre", "hint": "Garantit une respiration basse, pas un blocage."}]'::jsonb),
('explosion','sensory','[{"text": "Appuie fort tes pieds dans le sol", "hint": "Évacuer vers le bas plutôt que d''exploser."}, {"text": "Passe les mains sous l''eau froide", "hint": "Le froid coupe net la montée d''adrénaline."}, {"text": "Secoue les bras pour décharger", "hint": "Imite ce que fait le corps après un stress."}]'::jsonb);

-- 2) Leçons de langue des signes réservées.
CREATE TABLE public.lsf_signs (
  key text PRIMARY KEY,
  collection text NOT NULL,
  theme_slug text NOT NULL,
  position integer NOT NULL,
  label text NOT NULL,
  gesture text NOT NULL,
  emoji text NOT NULL,
  image_data text,
  is_free boolean NOT NULL DEFAULT false
);
REVOKE ALL ON public.lsf_signs FROM anon, authenticated;
GRANT SELECT ON public.lsf_signs TO authenticated;
GRANT ALL ON public.lsf_signs TO service_role;
ALTER TABLE public.lsf_signs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Paid accounts read signs, others only free ones" ON public.lsf_signs
  FOR SELECT TO authenticated USING (is_free OR (select public.has_paid_access()));

-- 3) Liens de partage d'ordonnance : à durée limitée et désactivables.
CREATE TABLE public.document_share_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  document_id uuid NOT NULL REFERENCES public.family_medical_documents(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX document_share_links_document_idx ON public.document_share_links (document_id);
CREATE INDEX document_share_links_user_idx ON public.document_share_links (user_id);
REVOKE ALL ON public.document_share_links FROM anon, authenticated;
GRANT SELECT, INSERT ON public.document_share_links TO authenticated;
GRANT UPDATE (revoked_at) ON public.document_share_links TO authenticated;
GRANT ALL ON public.document_share_links TO service_role;
ALTER TABLE public.document_share_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads share links" ON public.document_share_links
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Owner creates share links" ON public.document_share_links
  FOR INSERT TO authenticated WITH CHECK (
    (select auth.uid()) = user_id
    AND revoked_at IS NULL
    AND expires_at <= now() + interval '7 days 5 minutes'
    AND EXISTS (SELECT 1 FROM public.family_medical_documents d WHERE d.id = document_id AND d.user_id = (select auth.uid()))
  );
CREATE POLICY "Owner revokes share links" ON public.document_share_links
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);

-- 4) Fichiers familiaux : les proches ouvrent, sans pouvoir fabriquer de lien.
DROP POLICY "Family shared medical docs read" ON storage.objects;
CREATE POLICY "Family shared medical docs read" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'family-medical-docs'
  AND public.can_family_storage_access(name, 'documents', 'read')
  -- Ouverture directe uniquement : un proche ne peut plus créer de lien qui survivrait au retrait de son accès.
  AND storage.allow_any_operation(ARRAY['object.get_authenticated','object.get_authenticated_info','object.delete','object.delete_many','object.upload','object.upload_update'])
);
DROP POLICY "Family shared child photos read" ON storage.objects;
CREATE POLICY "Family shared child photos read" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'child-photos'
  AND public.can_family_storage_access(name, 'routines', 'read')
  -- Ouverture directe uniquement : un proche ne peut plus créer de lien qui survivrait au retrait de son accès.
  AND storage.allow_any_operation(ARRAY['object.get_authenticated','object.get_authenticated_info','object.delete','object.delete_many','object.upload','object.upload_update'])
);

-- 5) Rôle administrateur : on ne peut vérifier que le sien.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') OR _user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

-- 6) Communauté : adhésion réservée à l'accès complet, pas d'auto-validation, statut fondatrice privé.
DROP POLICY "User joins community" ON public.community_members;
CREATE POLICY "User joins community" ON public.community_members FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND ((select public.has_paid_access()) OR (select public.has_role((select auth.uid()), 'admin')))
  );

CREATE FUNCTION public.other_admin_exists()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin' AND user_id <> auth.uid())
$$;
REVOKE ALL ON FUNCTION public.other_admin_exists() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.other_admin_exists() TO authenticated, service_role;

DROP POLICY "Admins update post status" ON public.community_posts;
CREATE POLICY "Admins update post status" ON public.community_posts FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK (
    (select public.has_role((select auth.uid()), 'admin'))
    -- Une administratrice ne valide pas son propre message dès qu'une autre peut le faire.
    AND (status <> 'approved' OR author_id <> (select auth.uid()) OR NOT (select public.other_admin_exists()))
  );

CREATE OR REPLACE FUNCTION public.get_community_authors(_user_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _me uuid := auth.uid();
  _result jsonb;
BEGIN
  IF _me IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public.is_community_member(_me) AND NOT public.has_role(_me, 'admin') THEN
    RAISE EXCEPTION 'Access denied';
  END IF;
  IF _user_ids IS NULL OR array_length(_user_ids, 1) IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  IF array_length(_user_ids, 1) > 200 THEN
    RAISE EXCEPTION 'Too many ids';
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO _result
  FROM (
    SELECT cm.user_id,
           cm.display_name,
           -- Le statut Famille fondatrice n'est renvoyé qu'à la personne concernée.
           CASE WHEN cm.user_id <> _me OR ff.tier_key IS NULL OR ff.tier_key = 'standard' THEN NULL ELSE ff.tier_key END AS founding_tier
    FROM public.community_members cm
    LEFT JOIN public.founding_families ff ON ff.user_id = cm.user_id
    WHERE cm.user_id = ANY(_user_ids)
  ) t;

  RETURN _result;
END;
$function$;

-- 7) Badges : la série est recalculée à partir des bilans réellement enregistrés.
CREATE FUNCTION public.set_checkin_time()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated') THEN NEW.created_at := now(); END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER emotion_checkins_server_time BEFORE INSERT ON public.emotion_checkins
  FOR EACH ROW EXECUTE FUNCTION public.set_checkin_time();

CREATE OR REPLACE FUNCTION public.award_badges(_badge_keys text[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _user_id uuid := auth.uid();
  _streak integer;
  _total bigint;
  _valid_keys text[];
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  WITH days AS (
    SELECT DISTINCT (created_at AT TIME ZONE 'UTC')::date AS d
    FROM public.emotion_checkins WHERE user_id = _user_id
  ), runs AS (
    SELECT d, d - (row_number() OVER (ORDER BY d))::integer AS run FROM days
  )
  SELECT count(*) INTO _streak FROM runs
  WHERE run = (SELECT run FROM runs ORDER BY d DESC LIMIT 1)
    AND (SELECT max(d) FROM days) >= (now() AT TIME ZONE 'UTC')::date - 1;

  SELECT count(*) INTO _total FROM public.emotion_checkins WHERE user_id = _user_id;

  SELECT array_agg(k) INTO _valid_keys
  FROM unnest(_badge_keys) AS k
  WHERE
    (k = 'first_checkin' AND _total >= 1) OR
    (k = 'streak_3'     AND _streak >= 3) OR
    (k = 'streak_7'     AND _streak >= 7) OR
    (k = 'streak_14'    AND _streak >= 14) OR
    (k = 'streak_30'    AND _streak >= 30) OR
    (k = 'checkins_10'  AND _total >= 10) OR
    (k = 'checkins_50'  AND _total >= 50);

  IF _valid_keys IS NOT NULL THEN
    INSERT INTO public.user_badges (user_id, badge_key)
    SELECT _user_id, unnest(_valid_keys)
    ON CONFLICT DO NOTHING;
  END IF;
END;
$$;

-- 8) Place Famille fondatrice : attribuée uniquement par la confirmation de paiement.
CREATE OR REPLACE FUNCTION public.claim_founding_slot(_user_id uuid, _payment_id text, _paid_cents integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _existing public.founding_families;
  _taken integer;
  _pos integer;
  _tier text;
  _price integer;
BEGIN
  -- Seule la confirmation d'un paiement (côté serveur) attribue une place.
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Access denied';
  END IF;
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'user_id is required';
  END IF;

  SELECT * INTO _existing FROM public.founding_families WHERE user_id = _user_id;
  IF _existing.user_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'created', false,
      'tier_key', _existing.tier_key,
      'position', _existing.position,
      'price_cents', _existing.price_cents
    );
  END IF;

  -- Sérialise l'attribution des places
  PERFORM pg_advisory_xact_lock(7700000000000042);

  SELECT count(*) INTO _taken FROM public.founding_families;
  _pos := _taken + 1;

  IF _taken < 5 THEN
    _tier := 'fondatrice'; _price := 2900;
  ELSIF _taken < 15 THEN
    _tier := 'pionniere'; _price := 4900;
  ELSIF _taken < 35 THEN
    _tier := 'premiere'; _price := 6900;
  ELSIF _taken < 55 THEN
    _tier := 'suivante'; _price := 7900;
  ELSE
    _tier := 'standard'; _price := 9700;
  END IF;

  INSERT INTO public.founding_families (user_id, position, tier_key, price_cents, payment_id)
  VALUES (_user_id, _pos, _tier, COALESCE(_paid_cents, _price), _payment_id);

  IF _tier <> 'standard' THEN
    INSERT INTO public.user_badges (user_id, badge_key)
    VALUES (_user_id, 'famille_' || _tier)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN jsonb_build_object(
    'created', true,
    'tier_key', _tier,
    'position', _pos,
    'price_cents', COALESCE(_paid_cents, _price)
  );
END;
$function$;
REVOKE ALL ON FUNCTION public.claim_founding_slot(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_founding_slot(uuid, text, integer) TO service_role;

-- 9) Ancienne affiliation (arrêtée) : plus aucun appel depuis un compte.
REVOKE ALL ON FUNCTION public.validate_pending_referrals(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_pending_referrals(integer) TO service_role;
REVOKE ALL ON FUNCTION public.ensure_ambassador_profile(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_ambassador_profile(uuid) TO service_role;
