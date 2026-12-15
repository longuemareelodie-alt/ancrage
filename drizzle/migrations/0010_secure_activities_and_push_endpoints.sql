-- 1) Activités : contenu réservé, lu depuis la base au lieu d'être livré dans l'appli.
CREATE TABLE public.child_activities (
  id text PRIMARY KEY,
  position integer NOT NULL,
  age text NOT NULL,
  troubles text[] NOT NULL DEFAULT '{}',
  title text NOT NULL,
  goal text NOT NULL,
  material text NOT NULL,
  steps text[] NOT NULL DEFAULT '{}',
  duration text NOT NULL,
  difficulty text NOT NULL,
  is_free boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX child_activities_position_idx ON public.child_activities (position);

GRANT SELECT ON public.child_activities TO authenticated;
GRANT ALL ON public.child_activities TO service_role;
ALTER TABLE public.child_activities ENABLE ROW LEVEL SECURITY;

-- Même règle que l'appli : premium, ou compte créé avant la date d'application du paiement.
-- La date de création vient du compte lui-même (non modifiable par l'utilisateur).
CREATE OR REPLACE FUNCTION public.has_paid_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    COALESCE((SELECT p.is_premium FROM public.profiles p WHERE p.user_id = auth.uid()), false)
    OR EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = auth.uid() AND u.created_at < timestamptz '2026-04-29T00:00:00Z'
    )
  );
$$;
REVOKE ALL ON FUNCTION public.has_paid_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_paid_access() TO authenticated, service_role;

CREATE POLICY "Paid accounts read activities, others only free ones"
  ON public.child_activities FOR SELECT TO authenticated
  USING (is_free OR public.has_paid_access());

INSERT INTO public.child_activities (id, position, age, troubles, title, goal, material, steps, duration, difficulty, is_free) VALUES
('massage-bebe-tamise',1,'0-12m',ARRAY['tsa','hypersensibilite']::text[],'Massage bébé à la lumière tamisée','Connexion corporelle, apaisement sensoriel','Huile bébé, lumière douce, musique calme',ARRAY['Tamiser la lumière','Mettre une musique douce','Masser lentement des pieds vers le ventre','Nommer chaque partie du corps doucement']::text[],'10–15 min','facile',true),
('bac-sensoriel-doux',2,'0-12m',ARRAY['tsa','hypersensibilite']::text[],'Bac sensoriel doux','Éveil sensoriel en douceur','Bac, tissus de textures variées, plumes, balles douces',ARRAY['Poser bébé devant le bac','Guider sa main doucement','Observer ses réactions','Ne jamais forcer']::text[],'5–10 min','facile',false),
('danse-vibrations',3,'0-12m',ARRAY['surdite']::text[],'Danse des vibrations','Ressentir la musique autrement','Enceinte posée au sol, musique avec basses',ARRAY['Poser bébé sur un tapis près de l''enceinte','Laisser ressentir les vibrations','Danser avec lui en le tenant']::text[],'10 min','facile',false),
('regards-mimiques',4,'0-12m',ARRAY['surdite','tsa']::text[],'Jeu de regards & mimiques','Communication non verbale, lien visuel','Aucun',ARRAY['Se mettre face à bébé','Faire des grimaces lentes','Attendre sa réaction','Imiter ses expressions']::text[],'5–10 min','facile',false),
('balancement-rythmique',5,'0-12m',ARRAY['tdah']::text[],'Balancement rythmique','Régulation du système nerveux','Transat, hamac bébé ou bras du parent',ARRAY['Bercer bébé en rythme régulier','Fredonner doucement','Maintenir le même rythme sans accélérer']::text[],'10–15 min','facile',false),
('lsf-tetee',6,'0-12m',ARRAY['tous']::text[],'LSF & tétée/biberon','Premiers signes, lien langagier','Aucun',ARRAY['Avant chaque tétée/biberon, faire le signe « manger »','Regarder bébé dans les yeux','Répéter à chaque fois']::text[],'À chaque repas','facile',false),
('bac-eau-tiede',7,'1-3a',ARRAY['tsa','hypersensibilite']::text[],'Bac à eau tiède','Exploration sensorielle sécurisée','Bac, eau tiède, petits jouets, éponges',ARRAY['Régler l''eau à température neutre','Introduire un objet à la fois','Laisser explorer sans forcer','Nommer ce qu''il touche']::text[],'15–20 min','facile',false),
('bulles-savon',8,'1-3a',ARRAY['tsa','hypersensibilite']::text[],'Bulles de savon','Focus visuel, apaisement, plaisir partagé','Liquide à bulles',ARRAY['Souffler des bulles lentement','Laisser l''enfant les regarder','L''inviter à les éclater','Signer « encore » quand il en veut plus']::text[],'10–15 min','facile',false),
('tambour-emotions',9,'1-3a',ARRAY['surdite']::text[],'Tambour des émotions','Expression par le rythme et les vibrations','Tambourin ou casserole + cuillère en bois',ARRAY['Frapper fort = colère','Frapper doucement = calme','Laisser l''enfant reproduire','Imiter ensemble']::text[],'10–15 min','facile',false),
('livre-images-lsf',10,'1-3a',ARRAY['surdite']::text[],'Livre d''images LSF','Apprentissage des signes en s''amusant','Livre imagier',ARRAY['Montrer l''image','Faire le signe LSF','Attendre l''imitation','Féliciter avec un grand sourire']::text[],'10 min','facile',false),
('parcours-moteur',11,'1-3a',ARRAY['tdah']::text[],'Parcours moteur maison','Dépenser l''énergie, travailler la concentration','Coussins, chaises, tunnel en carton',ARRAY['Créer un parcours simple','Montrer une fois','Laisser l''enfant explorer','Ajouter une étape à la fois']::text[],'20–30 min','moyen',false),
('pate-sensorielle',12,'1-3a',ARRAY['tdah']::text[],'Pâte à modeler sensorielle','Canaliser l''énergie, stimuler les mains','Pâte à modeler ou pâte à sel maison',ARRAY['Malaxer ensemble','Créer des formes simples','Nommer les couleurs','Signer les objets créés']::text[],'15–20 min','facile',false),
('peinture-doigts-allonge',13,'1-3a',ARRAY['moteur']::text[],'Peinture aux doigts allongé','Créativité, motricité fine adaptée','Peinture lavable, grande feuille au sol',ARRAY['Installer l''enfant confortablement','Tremper ses doigts','Laisser tracer librement','Valoriser chaque geste']::text[],'15–20 min','facile',false),
('chanson-signes-lsf',14,'1-3a',ARRAY['tous']::text[],'Chanson + signes LSF','Langage, lien, plaisir partagé','Aucun',ARRAY['Choisir une comptine simple','Ajouter les signes LSF des mots clés','Répéter tous les jours','Laisser l''enfant anticiper les signes']::text[],'5–10 min','facile',false),
('pareil-pas-pareil',15,'3-6a',ARRAY['tsa']::text[],'Jeu du « pareil / pas pareil »','Tri, attention, communication','Objets du quotidien variés',ARRAY['Poser 4 à 6 objets','Trouver ceux qui vont ensemble','Expliquer pourquoi','Pas de mauvaise réponse']::text[],'15 min','facile',false),
('coin-calme',16,'3-6a',ARRAY['tsa','hypersensibilite']::text[],'Coin calme personnalisé','Auto-régulation, sécurité émotionnelle','Tente ou coin avec coussins, objets sensoriels préférés',ARRAY['Créer le coin ensemble','Lui donner un nom choisi par l''enfant','L''utiliser quand il est débordé','Ne jamais le forcer à sortir']::text[],'À disposition en permanence','evolutif',false),
('timer-visuel',17,'3-6a',ARRAY['tdah']::text[],'Timer visuel + récompense','Gestion du temps, concentration','Timer visuel (Time Timer), tableau de récompenses',ARRAY['Fixer une tâche courte (5 min)','Lancer le timer','Féliciter à la fin','Augmenter progressivement']::text[],'5–15 min','facile',false),
('yoga-animaux',18,'3-6a',ARRAY['tdah']::text[],'Yoga des animaux','Régulation, motricité, plaisir','Tapis de sol',ARRAY['Imiter des animaux (serpent, lion, grenouille)','Relier chaque animal à une émotion','Respirer ensemble','Finir allongé en « étoile de mer »']::text[],'15–20 min','facile',false),
('lettres-pate',19,'3-6a',ARRAY['dys']::text[],'Lettres en pâte à modeler','Mémorisation kinesthésique des lettres','Pâte à modeler',ARRAY['Modeler une lettre ensemble','La tracer avec le doigt','Trouver des mots qui commencent par cette lettre','Signer la lettre en LSF']::text[],'15–20 min','moyen',false),
('theatre-emotions',20,'3-6a',ARRAY['surdite']::text[],'Théâtre des émotions','Expression faciale, communication non verbale','Miroir',ARRAY['Faire une émotion devant le miroir','L''enfant devine','Inverser les rôles','Signer l''émotion en LSF']::text[],'15–20 min','facile',false),
('jeu-souffle',21,'3-6a',ARRAY['moteur']::text[],'Jeu de souffle','Motricité buccale, jeu partagé','Balles de ping-pong, pailles, bougies',ARRAY['Souffler pour déplacer une balle','Faire des courses','Souffler une bougie','Adapter selon les capacités']::text[],'10–15 min','facile',false),
('carnet-emotions-illustre',22,'6-9a',ARRAY['tsa']::text[],'Carnet des émotions illustré','Identifier et nommer ses émotions','Carnet, feutres',ARRAY['Dessiner une émotion vécue','Lui donner un nom','Noter ce qui l''a déclenchée','Trouver ce qui aide']::text[],'15–20 min','moyen',false),
('jeu-role-structure',23,'6-9a',ARRAY['tsa']::text[],'Jeu de rôle structuré','Codes sociaux, communication','Aucun ou déguisements simples',ARRAY['Choisir une situation du quotidien','Jouer la scène','Inverser les rôles','Débriefing doux après']::text[],'20–30 min','moyen',false),
('mission-chronometre',24,'6-9a',ARRAY['tdah']::text[],'Mission chronomètre','Concentration, sentiment de compétence','Chronomètre, tâche simple',ARRAY['Fixer un défi (ranger sa chambre en 10 min)','Se chronométrer','Battre son propre record','Récompense symbolique']::text[],'10–20 min','facile',false),
('livre-audio-suivi-doigt',25,'6-9a',ARRAY['dys']::text[],'Livre audio + suivi du doigt','Compréhension, plaisir de lire autrement','Livre audio + livre physique',ARRAY['Écouter le livre audio','Suivre le texte avec le doigt','S''arrêter sur les mots difficiles','Pas de pression sur la vitesse']::text[],'20–30 min','moyen',false),
('karaoke-visuel',26,'6-9a',ARRAY['surdite']::text[],'Karaoké visuel','Rythme, expression, plaisir','Tablette ou TV avec paroles affichées',ARRAY['Afficher les paroles','Chanter/signer ensemble','Exagérer les expressions','Filmer pour se voir après']::text[],'15–20 min','facile',false),
('guide-social-illustre',27,'9-12a',ARRAY['tsa']::text[],'Mon guide social illustré','Autonomie sociale, confiance','Carnet, feutres ou ordinateur',ARRAY['Choisir une situation sociale complexe','Dessiner les étapes','Noter quoi dire/faire','Garder comme référence']::text[],'30 min','moyen',false),
('kanban-simplifie',28,'9-12a',ARRAY['tdah']::text[],'Tableau Kanban simplifié','Organisation, gestion des tâches','Post-its, tableau ou mur',ARRAY['3 colonnes : À faire / En cours / Fait','Une tâche par post-it','Déplacer ensemble','Célébrer les « Fait »']::text[],'10 min par jour','facile',false),
('carte-mentale-coloree',29,'9-12a',ARRAY['dys']::text[],'Carte mentale colorée','Mémorisation visuelle, organisation des idées','Feuille blanche, feutres de couleur',ARRAY['Mot central au milieu','Branches par thème','Images et couleurs','Pas de phrases complètes']::text[],'20–30 min','moyen',false),
('mini-dico-lsf',30,'9-12a',ARRAY['surdite']::text[],'Mini-dictionnaire LSF personnel','Autonomie, fierté de sa langue','Carnet, smartphone pour photos/vidéos',ARRAY['Choisir 5 signes par semaine','Les filmer ou les dessiner','Créer son carnet personnel','Partager avec la famille']::text[],'20–30 min','evolutif',false),
('journal-interactions',31,'12a+',ARRAY['tsa']::text[],'Journal de bord des interactions','Comprendre ses réactions, gagner en autonomie','Carnet ou appli notes',ARRAY['Noter une interaction difficile','Ce que j''ai ressenti','Ce qui aurait aidé','Ce que je referais pareil']::text[],'10 min par jour','moyen',false),
('pomodoro-adapte',32,'12a+',ARRAY['tdah']::text[],'Technique Pomodoro adaptée','Concentration, gestion du temps scolaire','Timer',ARRAY['15 min de travail','5 min de pause','3 cycles puis grande pause de 15 min','Adapter les durées selon l''enfant']::text[],'Selon les besoins','moyen',false),
('podcast-au-lieu-texte',33,'12a+',ARRAY['dys']::text[],'Podcast ou vidéo à la place du texte','Apprentissage autrement, confiance en soi','Smartphone, écouteurs',ARRAY['Identifier le sujet à apprendre','Trouver un podcast/vidéo','Prendre des notes vocales','Résumer à voix haute']::text[],'Selon le sujet','moyen',false),
('projet-sous-titres',34,'12a+',ARRAY['surdite']::text[],'Projet sous-titres','Autonomie, fierté, utilité','Smartphone, appli de sous-titrage',ARRAY['Choisir une vidéo courte','Créer les sous-titres','Partager en famille','Devenir « expert sous-titres » de la maison']::text[],'30–45 min','moyen',false),
('boite-a-outils',35,'12a+',ARRAY['tous']::text[],'Boîte à outils personnelle','Autonomie émotionnelle','Boîte physique ou carnet',ARRAY['Lister ce qui aide quand ça va pas','Objets sensoriels, musiques, activités','Décorer la boîte','L''enrichir au fil du temps']::text[],'30 min pour créer, évolutif','evolutif',false)
;

-- 2) Notifications : seules les adresses des services de notification reconnus sont acceptées.
ALTER TABLE public.push_subscriptions
  ADD CONSTRAINT push_subscriptions_endpoint_allowed CHECK (
    endpoint ~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'
  );
