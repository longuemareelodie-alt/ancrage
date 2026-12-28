-- 1) Communauté : une réponse n'est lisible que si le message auquel elle répond l'est aussi.
CREATE OR REPLACE FUNCTION public.community_parent_visible(_parent_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH RECURSIVE chain AS (
    SELECT id, parent_id, status FROM public.community_posts WHERE id = _parent_id
    UNION
    SELECT p.id, p.parent_id, p.status FROM public.community_posts p JOIN chain c ON p.id = c.parent_id
  )
  SELECT _parent_id IS NULL OR COALESCE(bool_and(status = 'approved'), false) FROM chain;
$$;
REVOKE ALL ON FUNCTION public.community_parent_visible(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_parent_visible(uuid) TO authenticated, service_role;

DROP POLICY "Members view approved or own posts" ON public.community_posts;
CREATE POLICY "Members view approved or own posts" ON public.community_posts FOR SELECT TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'admin'))
    OR (
      (select public.is_community_member((select auth.uid())))
      AND (author_id = (select auth.uid()) OR (status = 'approved' AND public.community_parent_visible(parent_id)))
    )
  );

-- 2) Communauté : la modération ne change que l'état d'un message, jamais son auteur ni son texte.
REVOKE UPDATE ON public.community_posts FROM anon, authenticated;
GRANT UPDATE (status) ON public.community_posts TO authenticated;

-- 3) L'adresse email d'un compte sert à rattacher un achat : seule le serveur peut la changer.
CREATE OR REPLACE FUNCTION public.keep_profile_email()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NEW.email IS DISTINCT FROM OLD.email THEN
    NEW.email := OLD.email;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER keep_profile_email_trigger BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.keep_profile_email();

-- 4) Invitations familiales : créées uniquement par la fonction contrôlée.
DROP POLICY "Users create their own invitations" ON public.family_invitations;
DROP POLICY "Users update their own invitations" ON public.family_invitations;
REVOKE INSERT, UPDATE, DELETE ON public.family_invitations FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_family_invitation(_email text, _role text, _note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  _user_id uuid := auth.uid(); _clean_email text := lower(trim(coalesce(_email,'')));
  _own_email text; _recent integer; _token text := encode(extensions.gen_random_bytes(24),'hex');
  _id uuid; _expires timestamptz; _household_id uuid; _member_role text; _old record;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  -- Même règle que l'écran : inviter un proche est réservé à l'accès complet.
  IF NOT public.has_paid_access() THEN RAISE EXCEPTION 'paid_required'; END IF;
  SELECT lower(u.email) INTO _own_email FROM auth.users u WHERE u.id=_user_id;
  IF _own_email=_clean_email THEN RAISE EXCEPTION 'self_invite'; END IF;
  -- Quota historique inchangé, sérialisé avant la création du foyer.
  PERFORM pg_advisory_xact_lock(hashtext(_user_id::text));
  INSERT INTO public.family_households(owner_user_id) VALUES (_user_id)
    ON CONFLICT (owner_user_id) DO NOTHING;
  SELECT id INTO _household_id FROM public.family_households WHERE owner_user_id=_user_id FOR UPDATE;
  INSERT INTO public.family_memberships(household_id,user_id,role,status)
    VALUES (_household_id,_user_id,'admin_familial','active') ON CONFLICT (household_id,user_id) DO NOTHING;
  SELECT count(*) INTO _recent FROM public.family_invitations
    WHERE inviter_user_id=_user_id AND created_at>clock_timestamp()-interval '24 hours';
  IF _recent>=20 THEN RAISE EXCEPTION 'rate_limited'; END IF;
  _member_role:=CASE WHEN _role IN ('maman','papa','autre_parent') THEN 'coparent_invite' ELSE 'membre_adulte' END;
  FOR _old IN SELECT * FROM public.family_invitations
    WHERE inviter_user_id=_user_id AND lower(email)=_clean_email AND status='pending' FOR UPDATE LOOP
    UPDATE public.family_invitations SET status='revoked',revoked_at=clock_timestamp(),revoked_by=_user_id WHERE id=_old.id;
    INSERT INTO public.family_permission_audit(household_id,invitation_id,actor_user_id,event_type,metadata)
      VALUES (_household_id,_old.id,_user_id,'invitation_superseded',jsonb_build_object('previous_status',_old.status));
  END LOOP;
  INSERT INTO public.family_invitations(inviter_user_id,email,role,personal_note,token,household_id,member_role)
    VALUES (_user_id,_clean_email,_role,nullif(trim(coalesce(_note,'')),''),_token,_household_id,_member_role)
    RETURNING id,expires_at INTO _id,_expires;
  INSERT INTO public.family_permission_audit(household_id,invitation_id,actor_user_id,event_type,metadata)
    VALUES (_household_id,_id,_user_id,'invitation_created',jsonb_build_object('role',_member_role));
  RETURN jsonb_build_object('id',_id,'email',_clean_email,'role',_role,'token',_token,'expires_at',_expires);
END;
$function$;

-- 5) Ancien programme ambassadeur (retiré) : plus aucune acceptation de contrat possible.
REVOKE ALL ON FUNCTION public.accept_ambassador_contract(text, text, text, text) FROM PUBLIC, anon, authenticated;
DROP POLICY "Users insert own contract acceptances" ON public.ambassador_contract_acceptances;
REVOKE INSERT, UPDATE, DELETE ON public.ambassador_contract_acceptances FROM anon, authenticated;

-- 6) Programme de 8 semaines : réservé à l'accès complet, lu dans la base et jamais livré dans l'appli.
CREATE TABLE public.parcours_content (
  key text PRIMARY KEY,
  content jsonb NOT NULL
);
REVOKE ALL ON public.parcours_content FROM anon, authenticated;
GRANT SELECT ON public.parcours_content TO authenticated;
GRANT ALL ON public.parcours_content TO service_role;
ALTER TABLE public.parcours_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Paid accounts read the programme" ON public.parcours_content
  FOR SELECT TO authenticated USING ((select public.has_paid_access()));
INSERT INTO public.parcours_content (key, content) VALUES
('semaines', $p$[{"numero":1,"titre":"Faire connaissance avec moi","intention":"Point de départ : où j’en suis aujourd’hui.","points":["Faire le point sur ma vie actuelle.","Identifier ce qui me pèse et ce qui me fait du bien.","Distinguer mes besoins de mes obligations.","Poser une intention personnelle."],"resultat":"Mon état des lieux personnel."},{"numero":2,"titre":"Comprendre mon fonctionnement","intention":"Apprendre à lire mes propres signaux.","points":["Identifier mes modes de fonctionnement.","Comprendre mes sources de surcharge.","Repérer mes facilités et mes difficultés.","Identifier mes besoins d’organisation et de stimulation."],"resultat":"Ma carte de fonctionnement personnel."},{"numero":3,"titre":"Accueillir mes émotions","intention":"Mettre des mots sur ce qui se passe en moi.","points":["Identifier mes émotions.","Repérer les situations déclenchantes.","Comprendre mes réactions sans me juger.","Construire ma boîte à outils émotionnelle."],"resultat":"Mon guide personnel pour traverser les émotions."},{"numero":4,"titre":"Retrouver mon énergie","intention":"Arrêter de fonctionner uniquement en mode survie.","points":["Identifier ce qui consomme mon énergie.","Repérer mes besoins de récupération.","Apprendre à reconnaître mes limites.","Construire des moments de respiration réalistes."],"resultat":"Ma carte énergétique et mes ressources."},{"numero":5,"titre":"Reprendre ma place","intention":"Faire de la place à mes besoins et à mes envies.","points":["Identifier mes valeurs.","Distinguer mes envies des attentes extérieures.","Travailler mes limites personnelles.","Apprendre à exprimer mes besoins."],"resultat":"Ma boussole personnelle."},{"numero":6,"titre":"Construire un quotidien qui me ressemble","intention":"Passer de la surcharge à une organisation adaptée.","points":["Identifier ce qui doit réellement être fait.","Adapter mon organisation à mon énergie.","Créer des routines souples.","Répartir les responsabilités et simplifier."],"resultat":"Mon système de quotidien personnalisé."},{"numero":7,"titre":"Oser avancer","intention":"Retrouver ma capacité à agir.","points":["Identifier ce qui me bloque.","Décomposer mes objectifs.","Expérimenter sans rechercher la perfection.","Transformer mes envies en petits pas concrets."],"resultat":"Mon plan d’action personnel."},{"numero":8,"titre":"Faire le point et continuer","intention":"Reconnaître mon évolution et préparer la suite.","points":["Comparer mon point de départ à aujourd’hui.","Identifier mes changements et mes apprentissages.","Repérer les outils qui me sont utiles.","Construire mon plan pour les prochaines semaines."],"resultat":"Mon bilan d’évolution et ma feuille de route."}]$p$::jsonb),
('jours', $p$[{"jour":1,"semaine":1,"titre":"Où est-ce que j'en suis aujourd'hui ?","exercice":"État des lieux personnel"},{"jour":2,"semaine":1,"titre":"Mon histoire, mon parcours","exercice":"Ligne de vie"},{"jour":3,"semaine":1,"titre":"Ce que je montre et ce que je ressens","exercice":"Deux colonnes : image extérieure et vécu intérieur"},{"jour":4,"semaine":1,"titre":"Ce qui me pèse","exercice":"Inventaire des charges et leviers d'action"},{"jour":5,"semaine":1,"titre":"Ce qui me fait du bien","exercice":"Inventaire des ressources"},{"jour":6,"semaine":1,"titre":"Mes attentes envers moi-même","exercice":"Exigences à assouplir"},{"jour":7,"semaine":1,"titre":"Mon premier bilan","exercice":"Bilan : découvertes, surprises et prochain pas"},{"jour":8,"semaine":2,"titre":"Ma manière de penser","exercice":"Cartographie mentale"},{"jour":9,"semaine":2,"titre":"Mon attention et ma concentration","exercice":"Journal d'observation de l'attention"},{"jour":10,"semaine":2,"titre":"Ma relation au temps","exercice":"Temps estimé contre temps réel"},{"jour":11,"semaine":2,"titre":"Mes déclencheurs de surcharge","exercice":"Carte des déclencheurs"},{"jour":12,"semaine":2,"titre":"Mes besoins sensoriels et environnementaux","exercice":"Carte sensorielle"},{"jour":13,"semaine":2,"titre":"Mes facilités et mes difficultés","exercice":"Forces, difficultés et adaptations"},{"jour":14,"semaine":2,"titre":"Mon portrait de fonctionnement","exercice":"Portrait de fonctionnement v1"},{"jour":15,"semaine":3,"titre":"Identifier mes émotions","exercice":"Météo intérieure"},{"jour":16,"semaine":3,"titre":"Ce qui déclenche mes émotions","exercice":"Chaîne événement-pensée-émotion-réaction-besoin"},{"jour":17,"semaine":3,"titre":"Mon dialogue intérieur","exercice":"Réécriture de phrases autocritiques"},{"jour":18,"semaine":3,"titre":"Ma colère et mes frustrations","exercice":"Besoins et limites derrière la colère"},{"jour":19,"semaine":3,"titre":"Ma tristesse et ma vulnérabilité","exercice":"Écriture libre facultative et ressources de soutien"},{"jour":20,"semaine":3,"titre":"Mes émotions dans mes relations","exercice":"Carte relationnelle"},{"jour":21,"semaine":3,"titre":"Ma boîte à outils émotionnelle","exercice":"Boîte à outils émotionnelle"},{"jour":22,"semaine":4,"titre":"Où part mon énergie ?","exercice":"Classement énergivore/neutre/ressourçant"},{"jour":23,"semaine":4,"titre":"Reconnaître mes signaux de fatigue","exercice":"Signaux physiques, émotionnels, mentaux et comportementaux"},{"jour":24,"semaine":4,"titre":"M'autoriser à faire une pause","exercice":"Freins au repos et pause réaliste"},{"jour":25,"semaine":4,"titre":"Mes limites personnelles","exercice":"Limites acceptables, conditionnelles et non souhaitées"},{"jour":26,"semaine":4,"titre":"Arrêter de vouloir tout porter","exercice":"Carte des responsabilités"},{"jour":27,"semaine":4,"titre":"Créer mes moments de récupération","exercice":"Menu de récupération 5/15/30 minutes"},{"jour":28,"semaine":4,"titre":"Mon bilan énergétique","exercice":"Plan de préservation de l'énergie"},{"jour":29,"semaine":5,"titre":"Qui suis-je en dehors de mes rôles ?","exercice":"Portrait des goûts et aspirations"},{"jour":30,"semaine":5,"titre":"Mes valeurs","exercice":"Choix de cinq valeurs et exemples concrets"},{"jour":31,"semaine":5,"titre":"Mes envies oubliées","exercice":"Liste de vingt envies"},{"jour":32,"semaine":5,"titre":"Me libérer du regard des autres","exercice":"Attentes extérieures contre choix personnels"},{"jour":33,"semaine":5,"titre":"Apprendre à dire non","exercice":"Phrases de refus respectueuses"},{"jour":34,"semaine":5,"titre":"Retrouver confiance en moi","exercice":"Inventaire de compétences et réussites"},{"jour":35,"semaine":5,"titre":"Ma boussole personnelle","exercice":"Boussole personnelle"},{"jour":36,"semaine":6,"titre":"Mon quotidien actuel","exercice":"Photographie d'une journée"},{"jour":37,"semaine":6,"titre":"Mes priorités réelles","exercice":"Tri essentiel/important/attente/suppression/délégation"},{"jour":38,"semaine":6,"titre":"Mon organisation adaptée","exercice":"Choix d'un outil central"},{"jour":39,"semaine":6,"titre":"Mes routines réalistes","exercice":"Trois routines avec version minimale"},{"jour":40,"semaine":6,"titre":"Simplifier mon environnement","exercice":"Aménagement d'un espace"},{"jour":41,"semaine":6,"titre":"Demander et accepter de l'aide","exercice":"Carte de soutien et demande concrète"},{"jour":42,"semaine":6,"titre":"Mon système de vie","exercice":"Mode d'emploi du quotidien"},{"jour":43,"semaine":7,"titre":"Ce que je souhaite faire évoluer","exercice":"Évaluation de domaines de vie"},{"jour":44,"semaine":7,"titre":"Mes blocages","exercice":"Carte des obstacles"},{"jour":45,"semaine":7,"titre":"Sortir du tout ou rien","exercice":"Version minimale/habituelle/idéale d'une action"},{"jour":46,"semaine":7,"titre":"Décomposer mes objectifs","exercice":"Objectif découpé en étapes"},{"jour":47,"semaine":7,"titre":"Accepter l'imperfection","exercice":"Seuil du suffisamment bien"},{"jour":48,"semaine":7,"titre":"Mes réussites invisibles","exercice":"Journal des petites réussites"},{"jour":49,"semaine":7,"titre":"Mon plan d'action personnel","exercice":"Plan d'action avec indicateur personnel"},{"jour":50,"semaine":8,"titre":"Regarder le chemin parcouru","exercice":"Comparatif avant-maintenant"},{"jour":51,"semaine":8,"titre":"Mes apprentissages","exercice":"Synthèse des apprentissages"},{"jour":52,"semaine":8,"titre":"Mes outils essentiels","exercice":"Sélection des outils utiles"},{"jour":53,"semaine":8,"titre":"Mes limites et mes engagements","exercice":"Cinq engagements réalistes"},{"jour":54,"semaine":8,"titre":"Ma vision de la suite","exercice":"Projection à six mois"},{"jour":55,"semaine":8,"titre":"Ma feuille de route personnelle","exercice":"Feuille de route 90 jours"},{"jour":56,"semaine":8,"titre":"La lettre à moi-même","exercice":"Lettre à soi et bilan final"}]$p$::jsonb),
('textes', $p${"consigne":"Décrire une situation concrète, noter ce qui est observé et distinguer les faits des interprétations.","pratique":"Choisir une action de petite taille, facultative et adaptée à l'énergie du jour.","intention":"Explorer le thème « {titre} » avec curiosité, sans jugement et sans obligation de résultat.","labels":{"exercice":"Mes notes pour cet exercice","carnet_observe":"Qu'est-ce que j'observe ?","carnet_besoins":"Qu'est-ce que cela m'apprend sur mes besoins ?","carnet_essayer":"Qu'aimerais-je essayer ou préserver ?","pratique":"Ma petite action, si je le souhaite","trace_declic":"Mon déclic du jour","trace_besoin":"Mon besoin identifié","trace_pas":"Mon prochain pas","decouvert":"Ce que j'ai découvert","energie":"Ce qui m'a demandé le plus d'énergie","utile":"Ce qui m'a été utile","garder":"Ce que je souhaite garder","prochain_pas":"Mon prochain pas, si je le souhaite"}}$p$::jsonb);
