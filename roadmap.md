# Roadmap — Refonte UX (audit du 11/11/2026)

- [x] 1. Barre du bas fixe : Aujourd'hui · Famille · + · Moi · Menu
- [x] 2. Bouton + : actions rapides (émotion, journal, priorité, m'apaiser, créer un support, vider ma tête)
- [x] 3. Aujourd'hui allégé (émotion + priorités regroupées, raccourcis en double retirés, équipe réduite)
- [x] 4. Moi en 3 catégories (Mon équilibre, Mon évolution, Mes souvenirs et mon histoire)
- [x] 5. Famille : cartes compactes + entrée Santé de la famille ; Santé rattachée à Famille
- [x] 6. Menu « Explorer Nanãh » avec recherche et catégories
- [x] 7. Bouton jour/nuit sans chevauchement (en-tête Aujourd'hui + Menu)
- [x] 8. Vérification téléphone de tous les écrans
- [x] Nana lot 01 : modèle additif appliqué ; clôture du contrôle d’historique des migrations.
- [x] Nana lot 02 : préparer les RPC d’invitation, validation propriétaire et autorisations sur les cinq tables.
- [x] Nana lot 02 : préparer les adaptateurs applicatifs et les contrôles ciblés, sans activation ; 15 tests locaux réussis.
- [x] Nana lot 02 : préparer la livraison des SQL, du rapport, des risques et des empreintes.
- [x] Nana lot 02 : six raccordements frontend réalisés, gestion désactivée ; tests ciblés et aperçus publics vérifiés sans données réelles.
- [x] Nana lot 02 : neuf scénarios serveur exécutés localement ; neuf réussis cumulés après correction de la seule fixture d’expiration, Auth simulée.
- [x] Nana lot 02 : prérequis actifs vérifiés ; snapshot confirmé visuellement par la propriétaire.
- [x] Nana lot 02 : copie d’application autorisée et appliquée ; RPC, privilèges et comptages contrôlés, empreinte des 192 anciennes politiques inchangée.
- [x] Nana lot 02 : signatures actives vérifiées, panneau activé dans l’application existante et service d’envoi intégré dans le code sans déploiement.
- [x] Nana lot 02 : nouveaux tests d’activation et du service locaux, parcours navigateur avec comptes fictifs et réponses simulées ; aucun rejeu des suites antérieures.
- [ ] Nana lot 02 : contrôle Deno complet bloqué par une erreur préexistante dans le modèle partagé sepa-batch-ready.tsx (Preview reçoit un nombre) ; correction hors périmètre paiement, attend autorisation distincte.
- [ ] Nana lot 02 : déploiement du seul service d’envoi et publication de l’application attendent autorisation ; essais avec comptes réels de test et réception effective des e-mails restent à vérifier après déploiement.
- [x] Nana lot 03 : SQL de bascule et retour arrière adaptés, lectures partagées raccordées, espaces privés préservés ; contrôles locaux ciblés réussis sans migration active.
- [x] Nana lot 03 : SQL autorisé appliqué sur Nana actif ; sept anciennes politiques retirées, droits et empreintes des données contrôlés, compilation réussie.
- [ ] Nana lot 03 : publication attend une autorisation distincte ; parcours réels multi-comptes et accès aux fichiers restent à vérifier après publication.

- [x] Finalisation quotidienne : champs des statistiques corrigés et erreurs visibles ; aide immédiate attend le contexte du compte.
- [x] Vider ma tête : brouillon privé persistant, restauration et identifiants stables pour les reprises sans doublons.
- [x] Copilote intelligent : profil existant, objectifs et priorités du jour raccordés ; temps disponible et accompagnement modifiables ; huit tests de règles et six contrôles navigateur fictifs réussis, sans déploiement.
- [x] Organisation quotidienne : rendez-vous, priorités et tâches réunis ; charge adaptée au temps et à l’énergie, déplacement, report et recalcul après imprévu enregistrés et synchronisés avec le copilote ; cinq tests de règles et huit contrôles téléphone fictifs réussis.
- [x] Bilan de journée : bilan facultatif raccordé aux tâches et à l’humeur existantes, sauvegarde automatique, historique, reports et adaptation du copilote ; quinze tests de règles et six parcours téléphone fictifs réussis, sans déploiement.
- [x] Fiabilisation du bilan : dernière version sérialisée, confirmation serveur explicite, reprise après coupure et sortie confirmée ; huit contrôles réels et deux simulations réseau ciblées réussis, données de test nettoyées, sans déploiement.

- [x] Audit achat Nana : offre téléphone, erreurs et retours simulés vérifiés ; confirmations corrigées, 31 tests ciblés réussis, livraison sans déploiement.
- [ ] Finalisation achat Nana : email invité obligatoire, promo Klarna, devis persistant, confirmations concurrentes et identité commerciale ; tests simulés uniquement, sans déploiement.
- [ ] Audit achat Nana : réception effective des emails et activation réelle non vérifiées (nécessitent une transaction de test autorisée et un déploiement distinct).

## Nanãh — finalisation prioritaire
- [x] Fidélité photo : habillage partagé des écrans intérieurs, lapin recréé et cartes ; Moi, Famille, Menu, Avancer, Organisation et Aujourd’hui contrôlés, navigation inchangée. Les autres écrans héritent de l’habillage mais n’ont pas été vérifiés individuellement.
- [x] Maquette Nanãh : style doux des hubs, Aujourd’hui et Avancer, lapin existant ; navigation conservée, aucune modification de données.
- [x] Maquette Nanãh : Moi vérifié sur ordinateur et téléphone, Aujourd’hui et Avancer sur téléphone ; cinq entrées et ouverture du + contrôlées, compilation réussie.
- [x] Retirer déclenchement de commissions et entrées commerciales ; fonctions de rémunération désactivées localement, historiques préservés.
- [x] Préparer propriétaire de confirmation, états par opération et clôture vérifiée ; SQL non appliqué.
- [x] Tests ciblés et livraison locale ; aucun déploiement ni paiement réel.
- [x] Paiement : reprise automatique d’une confirmation interrompue (garde de 5 minutes renouvelée à chaque étape, relance par Mollie), vérifiée en base par simulation annulée et 44 tests.
- [ ] Paiement : activation et réception des emails après un vrai paiement non vérifiées (nécessitent une transaction de test autorisée).
- [ ] Retrait complet de l’affiliation Cloud : droits des anciens RPC et éventuelles tâches planifiées à traiter après autorisation de modification Cloud.
- [x] Parcours d’évolution : trame « Mon chemin vers moi » (8 semaines, intention, résultat) affichée dans Avancer, sans progression enregistrée.
- [x] Parcours d’évolution : 56 fiches et 8 bilans de semaine intégrés dans Avancer (réponses privées, pause, reprise à la dernière fiche), essai réel sur téléphone réussi et données d’essai retirées.
- [ ] Parcours d’évolution : textes des 48 séquences et définition de C.L.A.R.T.É. à fournir ; relecture éditoriale et juridique des fiches par la propriétaire avant publication.
- [ ] Vidéo de la page de vente : elle parle encore d’Éclosia, à refaire au nom de Nanãh.
- [x] Cohérence de marque : « Nanãh » dans les écrans, messages, menus, exports et traductions ; adresses et textes juridiques inchangés, quatre écrans téléphone et 17 tests vérifiés.
- [x] Partage social : aperçu animé de cinq secondes créé, publié en asset et rattaché aux métadonnées avec image fixe de repli ; affichage Messages/WhatsApp à vérifier après publication.
- [ ] Adresse web : adresses autour de Nanãh proposées ; choix et achat en attente, digitalmamanlibre.com reste en service.
- [x] Page de vente : refaite au style Nanãh (lapin, ivoire, pastels, boutons roses), écran Aujourd’hui à jour, sections « soin de toi » et « après l’achat » ; vérifiée sur téléphone et ordinateur, achat inchangé. Non publiée.
- [x] Sécurité (28/12) : 33 constats sélectionnés corrigés (fichiers familiaux, contenus réservés, paiement, journaux, communauté, badges, invitations), base mise à jour et services déployés.
- [ ] Sécurité : publication à faire par la propriétaire ; sans elle, les proches ne peuvent plus ouvrir les fichiers partagés sur le site en ligne.

## Évolution 1 — Espace Moi connecté
- [x] Portrait (faits séparés de l’IA), Copilote (émotion du jour, étapes d’objectifs, aide immédiate) et petits moments liés au compte ; 28 tests ciblés et essai téléphone réussis, sans migration ni déploiement.
- [x] Validation finale : 13 tables contrôlées avec les deux comptes réels autorisés ; lectures croisées vides, portraits conformes aux données disponibles, moments distincts (1 / 3), déconnexion et nouvelle session d’Élodie vérifiées ; aucune donnée fictive, migration ou déploiement.
- [x] Conservation des petits moments : correction décrite seulement, conformément au choix de la propriétaire ; aucune modification des moments.
- [ ] Validation complémentaire : objectifs et étapes, émotion du jour et portrait rempli attendent des données réellement renseignées par les comptes autorisés ; aucun de ces cas n’a été remplacé par une simulation.
- [x] Conservation durable des moments : migration V2 autorisée et appliquée le 28/12 ; 5 anciens badges inchangés, 14 moments ajoutés depuis les données présentes ; écrans intégrés, 36 tests et essai téléphone réussis (enregistrement d'un ressenti simulé), sans publication.
- [x] Correction ciblée des ressentis : aide immédiate lit les deux chemins enregistrés, limite au jour local et aux dates UTC réellement utilisées par Calme en clair, relit avant chaque demande et bloque les suggestions en cas d’erreur ; essais réels en lecture seule et simulations distinctes, sans déploiement.
- [x] Dossier technique des petits moments : architecture vérifiée, trois scripts SQL non exécutés (conservation, reprise locale optionnelle, retour arrière), risques, sauvegarde et tests à prévoir livrés ; aucune modification applicative ou Cloud, arrêt avant toute autorisation d’exécution.
- [x] Revue finale avant SQL (28/12) : scripts v2 testés sur base jetable (100 contrôles conformes), rapport livré ; rien appliqué.
- [x] Intégration des petits moments préparée et testée hors de l’application (`.lovable/prepared/nanah-moments`) : lecture durable, envoi du fuseau par les deux écrans actifs (Checkin.tsx exclu, inaccessible), erreurs et tests.
- [ ] Petits moments : publication à faire par la propriétaire pour que le site en ligne affiche l'historique durable.
- [ ] Hors périmètre, à décider : la suppression de compte n’efface pas journal, fiches famille, supports ni objectifs (d’après le code).

## Aujourd’hui connecté — périmètre ciblé
- [x] Relier la synthèse et les priorités aux données existantes ; petites avancées et erreurs visibles.
- [x] Adapter l’action du Copilote à la charge : 42 tests ciblés et cinq contrôles navigateur simulés (390 × 844 / 1280 × 1800), toutes écritures bloquées, sans publication.

## Mon portrait intelligent (sans publication)
- [x] Cinq rubriques, corriger / masquer, espaces masqués respectés, journal privé non lu ; tests ciblés.
- [x] Choix confirmé : « Moi » masqué, ses notes ne sont pas utilisées.
- [ ] Publication, sur accord.

## Continuité de « Moi » (sans publication, sans migration)
- [x] Chronologie réelle (chemin, frise), même jour sous les émotions, dates des petits moments, relectures dans le livre, Copilote sans « Moi » masqué ; tests ciblés.
- [ ] Publication, sur accord.

## Famille intelligente (sans migration, sans publication)
- [x] Urgence à part, échéances, recherche familiale, fiches et passage entre membres, « Pour qui ? » sur rendez-vous et traitements, Copilote limité aux accès et espaces actifs ; tests d'isolation.
- [ ] Publication, sur accord.
- [ ] Rappels de traitement calculés en heure universelle (décalage possible en France) : correction proposée, attend l'accord.
- [ ] Hors périmètre : un ancien message du module « Comment tu te sens » parle encore d'essai gratuit ; des tests de la page d'achat échouent.

## Budget intelligent (sans migration, sans publication)
- [x] Solde disponible, synthèse, échéances, estimation jusqu'à la prochaine rentrée, risques, correction des catégories, épargne, historique, Copilote sans IA ; tests ciblés.
- [ ] Publication, sur accord.
- [ ] Statistiques affiche encore le reste sans les factures (hors périmètre).
- [x] Organisation intelligente : agenda jour / semaine / mois, ajout et déplacement d’événements, tâches urgentes et importantes, historique, conflits et répartition proposée ; 12 tests ciblés et contrôle téléphone sans écriture. Sans migration ni publication.
- [x] Santé et bien-être : prochains rendez-vous, recherche santé, modification des rendez-vous et questions à préparer, présentation et fin de suivi des traitements, suivi facultatif du bien-être ; 11 tests ciblés et contrôle téléphone sans écriture. Sans migration ni publication.
- [ ] Envoi des rappels : heure des traitements (décalage de 1 à 2 h), notification du matin jamais envoyée en hiver, e-mails de santé impossibles à couper ; laissé tel quel pour l'instant (choix de la propriétaire, 28/12) ; corriger met en service immédiatement.
- [x] Autonomie et ressources : recherche, thèmes et fiches enregistrées, « Mes démarches » (étapes, documents, échéances, rappel facultatif), liens avec « Nanãh m’aide » ; 9 tests ciblés et contrôle téléphone sans écriture. Sans migration ni publication.
- [x] Personnalisation : modules du Menu, raccourcis, accueil adapté, taille du texte, contraste, animations, détail et ton du Copilote, suggestions désactivables, réinitialisation ; 12 tests ciblés et contrôle téléphone et ordinateur sans écriture. Sans migration ni publication.
- [x] Copilote intelligent (transversal) : faits, manques et suggestions distingués, éléments déjà notés, confirmation avant toute écriture, succès annoncé seulement si enregistré, alléger la journée, espaces masqués ; 10 tests ciblés et essai téléphone sans écriture. Sans migration ni publication.

## Expérience mobile & PWA (sans publication)
- [x] Remplacer l'icône d'installation par le lapin Nanãh (choix confirmé le 29/12).
- [x] Corriger les lectures en échec de la journée et des réglages de notification ; fiche d'urgence et frise déjà protégées.
- [x] Corriger les débordements ciblés, fenêtres, zones tactiles et éléments flottants.
- [x] Alléger le chargement initial ; conserver le service de notifications sans cache hors ligne.
- [x] Vérifier six pages et menu à 320, 360, 375, 430, 768 et 1280 px ; interruptions réseau simulées sur fiche/frise ; six tests ciblés réussis. Installation et mise à jour sur vrais iOS/Android non vérifiées, attendent appareil et publication autorisée.

## Documents complémentaires reçus — sans publication, déploiement, migration ni paiement
- [ ] Sécurité & confidentialité : vérifier les constats réels et tests d'accès, préparer tout SQL nécessaire sans l'appliquer.
- [ ] Fiabilité & qualité : erreurs, boutons, sauvegardes et tests de non-régression ciblés.
- [ ] Assistance & support : FAQ, signalements et suivi isolé ; vérifier les mécanismes existants avant toute extension.
- [ ] Administration : centraliser les écrans autorisés ; statistiques et gestion nécessitant de nouveaux droits à présenter avant modification.
- [ ] Écosystème unifié : liens et sources communes, sans permissions élargies.
- [ ] Onboarding : reprise et choix facultatifs, sur le parcours existant.
- [ ] Notifications : catégories, silence, report, doublons ; envois conservés tant qu'une modification n'est pas autorisée.
- [ ] Bibliothèque : favoris et ressources existants, sans copie parallèle.
- [ ] SEO : pages publiques et fichiers d'indexation, sans traceur nouveau.
- [ ] Identité visuelle : finitions ciblées et navigation cohérente, sans reconstruction.
- [ ] Lancement : rapport prêt / à corriger / bloquant fondé sur les vérifications, aucune mise en production.
- [ ] Acquisition : parcours public et partage ; inscription marketing à examiner avant création d'un stockage ou envoi.
- [ ] Fidélisation : reprise, progression factuelle et assistance, aucun mécanisme financier.

- Sécurité : contrôles de base sans constat ; analyse approfondie lancée le 01/01, résultat attendu. Ne constitue pas une preuve réelle d’isolation entre comptes.
- Ensemble des tests : 491 réussis / 11 anciens échecs sur page d’achat et mentions d’essai gratuit ; corrections de fiabilité à traiter sans changer le paiement.
- Ordre des documents complémentaires : attend le choix de la propriétaire ; priorité utilisée « Sécurité et lancement ».
