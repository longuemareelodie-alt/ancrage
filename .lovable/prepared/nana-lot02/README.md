# Nana — préparation du LOT 02 et clôture du LOT 01

## Statut

Préparation seulement. Aucun SQL du LOT 02 n’a été exécuté. Aucun déploiement, aucune modification de données réelles et aucun nouvel environnement Cloud. Les fichiers applicatifs sont conservés sous `.lovable/prepared/nana-lot02/app`, sans import dans l’application active. Les lots 02A, 02B et 03 restent hors intervention.

Cette livraison adapte le script 02 déjà préparé ; elle ne constitue pas un nouvel audit général et ne rejoue pas les 51 tests antérieurs.

## LOT 01 — rapport post-exécution clôturé

L’inspection de l’historique des migrations est maintenant réussie : trois migrations appliquées, historique cohérent, aucun constat. Le dernier contrôle précédemment interrompu est donc confirmé.

Le fichier LOT 01 autorisé conserve son SHA-256 :
`dfff99c91da0c08c19ff0db22065a2ccbaa9e29bd9ac8d1a33124b24a713ff2c`.

La migration enregistrée omet uniquement les deux bornes BEGIN / COMMIT, remplacées par la transaction de l’outil. Son empreinte était :
`2b0df1aeeb38c11e86d8e6bd5c70f909d1f342821e33eb8798fa4fba167856b5`.

Les cinq tables sont présentes, appartiennent à postgres et disposent de RLS. Les colonnes, contraintes composites, 12 index explicites, cinq fonctions et le déclencheur ont été contrôlés après application. Les contraintes sont validées, les index valides et prêts. Les fonctions privilégiées ont le propriétaire postgres et le search_path pg_catalog, public. Les clients n’ont pas de privilège de mutation sur les nouvelles tables ; aucun accès anonyme. Les quatre fonctions de contrôle sont accessibles aux comptes authentifiés et au service ; le déclencheur n’est pas appelable par ces rôles.

État confirmé lors de cette préparation : 2 foyers, 2 adhésions propriétaires, 12 rattachements de profils, 0 permission et 0 entrée de journal. Aucun rattachement propriétaire/profil incohérent.

Les 192 anciennes politiques public/storage ont une empreinte inchangée :
`6dcc5c1cf11bfc8c2a8a9d354926c442`. Les sept anciennes politiques familiales existent toujours.

La nouvelle comparaison en lecture seule confirme les comptages et le contenu historique des huit tables suivantes, identiques aux relevés précédant le LOT 01 :

| Table | Lignes | Comptage et contenu historique |
|---|---:|---|
| agenda_events | 54 | inchangés |
| appointments | 13 | inchangés |
| medications | 3 | inchangés |
| family_medical_profiles | 12 | inchangés |
| family_medical_documents | 1 | inchangés |
| family_invitations | 0 | inchangés |
| child_situations | 0 | inchangés |
| child_situation_observations | 0 | inchangés |

Cette comparaison cible le périmètre familial concerné, pas toutes les tables des autres modules. Elle n’est ni une sauvegarde ni un test de restauration. Le snapshot de référence confirmé par la propriétaire reste celui du 13 décembre 2026 à 03:41:41 UTC.

## SQL préparé

`02-invitations-permissions-rpc.sql` utilise exclusivement les cinq tables du LOT 01. Il ne crée aucune table et ne modifie aucune politique RLS. Il remplace les RPC historiques d’invitation et prépare la gestion des membres et permissions. Les nouveaux noms de fonctions ont été contrôlés : aucune collision dans la base active.

### Identité et acceptation

- L’adresse est lue dans auth.users pour auth.uid(), avec email_confirmed_at non nul. L’adresse du profil modifiable n’est jamais une preuve d’identité.
- L’identité est vérifiée avant toute réponse idempotente d’acceptation.
- L’invitation et l’adhésion sont verrouillées dans la même transaction, après verrou du foyer.
- L’expiration est contrôlée après attente du verrou, avec clock_timestamp().
- Une acceptation crée une adhésion pending_review, sans permission et sans rôle actif automatique.
- Une invitation acceptée par son destinataire prend elle aussi le statut pending_review : elle ne satisfait pas les anciennes politiques qui accordent un partage global sur status=accepted.
- La validation propriétaire ne transforme pas l’invitation en accepted. Le partage granulaire se lit via les nouveaux contrôles/RPC ; l’activation de tous les parcours de données reste à réaliser au LOT 03.
- Une invitation révoquée n’est jamais réactivée. Une nouvelle invitation distincte peut créer une nouvelle demande, tracée, sans restaurer les anciennes permissions.
- Une adhésion déjà active ou en attente n’est pas écrasée par une deuxième invitation.

### Décisions du propriétaire

Seul family_households.owner_user_id correspondant à auth.uid() peut valider, changer les rôles, accorder ou révoquer. Le rôle admin_familial invité ne confère pas cette habilitation.

| RPC | Contrat préparé |
|---|---|
| create_family_invitation | Jeton serveur, foyer propriétaire, invitations remplacées tracées |
| accept_family_invitation | Identité confirmée ; résultat accepted/reason/membership_id/membership_status |
| activate_family_membership | Validation propriétaire et reconfirmation du destinataire ; zéro permission ajoutée |
| set_family_member_role | Rôle social/technique sans permission implicite |
| grant_family_permission | Membre actif ; foyer/profil cohérents ; catégorie/opération explicites |
| revoke_family_permission | Révocation immédiate ; retrait des écritures du même périmètre si lecture retirée |
| revoke_family_membership | Révocation du membre, de ses permissions et des invitations liées |
| revoke_family_invitation | Révocation du lien et de la relation concernée, sans suppression |
| get_family_management | Vue de gestion réservée au propriétaire |
| get_family_invitation_by_token | Réponse publique minimale ; détails seulement pour le destinataire confirmé |
| get_shared_family_profiles | Champs de profil filtrés selon les permissions explicites |

require_family_owner_locked est un helper privé, non appelable par les clients. Les RPC privilégiées appartiennent à postgres, avec search_path pg_catalog, public. Les privilèges EXECUTE sont explicites ; le seul accès anonyme est l’aperçu minimal d’invitation.

Les droits directs INSERT/UPDATE/DELETE/etc. sur family_invitations sont retirés aux clients. Ceci change les privilèges, pas les anciennes politiques RLS. C’est nécessaire pour empêcher le contournement des transitions par une écriture directe. Les contrôles finaux refusent les droits excessifs directs ou hérités.

### Historique

Les invitations et permissions ne sont jamais supprimées. Une permission réaccordée après révocation reçoit une nouvelle ligne ; l’ancienne n’est pas réactivée. Les décisions et anciens statuts sont consignés dans family_permission_audit.

Le SQL prépare une transition des éventuelles invitations accepted vers pending_review, avec journal avant changement et conservation de accepted_by / accepted_at. Il y en a actuellement zéro. Cette transition sera une modification de statut réelle uniquement lors d’une exécution ultérieure autorisée.

Un échec du journal provoque l’échec de toute l’instruction RPC : aucune mutation partielle n’est volontairement capturée ou validée. Le test d’atomicité serveur est fourni mais n’a pas été exécuté.

## Code applicatif préparé, non branché

- `app/src/lib/familyAuthorization.ts` : API de gestion, statut d’acceptation distinct des permissions, projection explicite par membre/foyer/profil/catégorie/opération, invalidation après succès serveur uniquement.
- `app/src/lib/familyInvitations.ts` : copie adaptée du module existant, gestion de pending_review et des jetons terminaux ; compatibility helper conservé.
- `app/src/hooks/useAcceptPendingInvitation.ts` : copie adaptée, message de demande en attente sans annonce d’accès ; nouvelle tentative après confirmation de l’adresse.
- `app/src/pages/Invitation.tsx` : copie adaptée pour ne plus annoncer « déjà rejoint » à une demande en attente.
- `app/src/components/profil/FamilyPermissionsPanel.tsx` : panneau propriétaire préparé, membres à valider et formulaires sans choix implicite de membre/profil/catégorie/opération ; révocations séparées.
- `app/supabase/functions/send-family-invitation/index.ts` et `invitationSendGate.ts` : copie ciblée du service existant ; refus d’envoi si lien non pending, expiré ou révoqué. Aucun autre service d’e-mail n’a été changé.

Après autorisation et application du LOT 02 : régénération des types par l’outil de migration, installation des copies adaptées dans leurs chemins actuels, liaison du panneau propriétaire et invalidation des requêtes familiales après décision. Le transport du module préparé doit être relié à l’actuel client via une fonction rpc compatible avec les types alors régénérés. Le panneau doit recevoir une API stable et l’identité propriétaire issue de la session, jamais une preuve d’habilitation simplement transmise par le navigateur. L’autorisation reste contrôlée par chaque RPC serveur.

Ces étapes de branchement/déploiement ne sont pas exécutées aujourd’hui. Les types générés de l’application n’ont pas été modifiés pour anticiper une migration non appliquée.

## Contrôles réellement exécutés

- Analyse syntaxique locale du SQL : 46 instructions PostgreSQL et 17 blocs PL/pgSQL analysés avec pglast, sans connexion SQL ni exécution des fonctions.
- Tests des adaptateurs : **15 réussis, 0 échoué** via la commande de test du projet, configuration isolée et deux workers maximum.
- Transpilation du panneau propriétaire réussie. Ce n’est pas un contrôle complet de types ni un test visuel du panneau.
- Contrôles en lecture seule sur le schéma actif : dépendances, noms disponibles, privilèges nécessaires, absence de contrainte CHECK bloquant pending_review, journal compatible, schéma extensions pour pgcrypto.
- Aucun import des sources préparées depuis src ou les fonctions actives.

## Tests préparés, NON exécutés

`tests/server.integration.test.ts` : huit scénarios ciblés, protégés par opt-in et URL exclusivement localhost/127.0.0.1/::1 : mauvais destinataire, adresse non confirmée, expiration, révocation, cycle acceptation/validation/droits/révocation, admin familial non propriétaire, concurrence validation/révocation, privilèges directs/anonymes et aperçu sans données privées.

Ces tests nécessitent un serveur local jetable et des comptes fictifs précréés avec Auth, plus des fixtures dédiées. Aucun compte réel ni nouveau serveur n’est créé par cette livraison. Les fixtures sont fournies par NANA_LOCAL_TEST_FIXTURES ; elles doivent comprendre accounts.owner/guest/other/familyAdmin, une session locale unconfirmed, les tokens valid/unconfirmed/expired/revoked/publicPreview, les IDs household/profile/otherProfile/otherMembership/raceMembership/invitationId/ownerUserId. Utiliser des adresses fictives example.invalid et des relations isolées, dont raceMembership distincte du scénario principal.

`tests/atomicite-journal.local.sql` : un scénario d’échec forcé de journal, réservé à une base locale nana_test_*, sous transaction finalement annulée. Il vérifie que ni l’acceptation ni la création d’adhésion n’est validée en l’absence de traçabilité. Variables psql guest_id et invitation_token requises. Aucun changement direct de auth.users.

`02-controles-lecture-seule.sql` prépare les relevés de politiques, propriétaires, fonctions et statuts pour une future application autorisée.

Bilan : **15 tests locaux exécutés et réussis ; 8 scénarios serveur + 1 test d’atomicité non exécutés.** Aucun des 51 tests précédents n’a été rejoué.

## Risques restants et points d’arrêt

1. Le SQL adapté n’a pas été exécuté : la syntaxe ne confirme pas son comportement réel, les verrous, l’atomicité et les ACL à l’exécution.
2. Les sept politiques anciennes restent permissives pour les invitations historiques accepted tant que le LOT 02 n’a pas été appliqué. Le LOT 01 seul ne ferme pas l’ancien partage.
3. Après LOT 02, les nouvelles acceptations ne déclenchent plus ces anciens accès ; le partage fonctionnel complet exige les adaptations de requêtes/Storage prévues au LOT 03. Aucune politique Storage n’est modifiée ici.
4. Les écrans préparés ne sont pas branchés ni testés visuellement. Le service d’envoi copié n’est pas déployé.
5. Une révocation bloque les demandes serveur suivantes après commit ; elle ne retire pas une donnée déjà affichée/téléchargée ni une URL de fichier déjà signée. Ces limites doivent être traitées dans le chantier de documents/Storage, pas masquées dans ce lot.
6. Un e-mail déjà en cours d’envoi ne peut pas être rappelé. Son lien révoqué reste cependant inutilisable côté serveur.
7. Les anciens partages avec identité devenue incohérente restent à reconfirmer ; pas de réparation automatique.
8. Le SQL n’est pas destiné à être rejoué aveuglément : les trois nouvelles fonctions utilisent CREATE, donc une collision bloque la transaction. Vérifier leur absence et l’historique avant toute application.
9. Les protections des corrections/effacements légaux appartiennent au LOT 02B, non exécuté et non modifié ici. Une permission delete ne vaut pas habilitation à un effacement légal.

Arrêt après préparation. Toute application, installation dans l’app active et tout déploiement attendent une autorisation distincte.

## Coût de cette préparation

13,36 crédits Lovable enregistrés lors du relevé avant livraison. Le total final n’est pas encore arrêté ; estimation de clôture : 14 à 15 crédits. Aucun nouvel environnement Cloud créé. La consommation Cloud des lectures ciblées n’est pas mesurée ici.
