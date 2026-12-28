# Conservation durable des petits moments — accord demandé

Décision de la propriétaire le 28/12/2026 à 13:17 UTC : **Préparer seulement**. Cette proposition reste non appliquée.

## Problème confirmé
« Mes petits moments » recalcule les moments depuis les données sources. L’historique `user_badges` existe déjà, avec une unicité compte/clé et une lecture limitée au propriétaire. Les insertions depuis l’application sont interdites ; `award_badges` ne traite que les anciens badges de suivi. Il ne peut donc pas enregistrer les petits moments actuels.

## Solution proposée et périmètre de la migration
- Réutiliser uniquement `public.user_badges`, sans nouvelle table ni modification des permissions existantes.
- Ajouter une fonction interne de calcul des petits moments depuis les seules données du compte concerné et une fonction authentifiée de synchronisation du compte connecté. Ne pas modifier `award_badges`.
- Ajouter des déclencheurs ciblés sur `private_journal_entries`, `emotion_checkins`, `autonomy_supports`, `family_medical_profiles`, `appointments` et `personal_goals` : enregistrer le premier déblocage au moment de l’action. Aucun moment historique ne sera effacé après modification ou suppression de sa source.
- Reprendre les moments déductibles des données actuelles par ajout seulement, sans écraser les dates ou les clés déjà présentes. Les moments dont la source a déjà disparu ne sont pas reconstructibles de cette manière.
- Conserver l’unicité compte/clé ; rendre les reprises et appels répétés sans doublon.
- Raccorder ensuite `src/pages/moi/MesBadges.tsx` et `src/lib/personalContext.ts` à cet historique ; adapter les célébrations de `src/lib/gentleBadges.ts` seulement si nécessaire pour cette conservation.

## Anciens moments du téléphone
La clé `eclosia_gentle_badges` contient une liste de moments sans identité de compte. Sur un appareil partagé, l’attribution automatique risquerait de transférer les moments d’une autre personne. Aucune reprise automatique n’est proposée. Conserver cette liste locale intacte ; une récupération ultérieure demanderait une confirmation explicite de son propriétaire, et un mécanisme ciblé à approuver séparément. Les moments « respiration » et « support imprimé » ne sont pas déductibles des tables actuelles.

## Risques et conséquences
Les données personnelles et les moments déjà enregistrés restent intacts. La migration ajoute seulement des traces de moments et les fonctions nécessaires, sans toucher aux paiements, aux accès commerciaux ou aux permissions familiales. Les déclencheurs ajoutent un petit traitement lors des six types d’actions concernés ; leurs erreurs devront être testées pour ne pas fragiliser les sauvegardes. Les tests de suppression seront faits sur des données d’essai isolées, jamais sur vos données réelles. L’isolation compte/compte, la reconnexion et les reprises seront vérifiées après autorisation. Aucun déploiement n’est inclus.

## Travail indépendant
La lecture des ressentis de l’aide immédiate est corrigée sans migration : lire `emotion_checkins.created_at` et `mood_responses.updated_at` dans le jour local courant, en vérifiant également `mood_responses.response_date` contre les dates UTC couvertes par cette journée (le formulaire enregistre un jour UTC). Relire avant chaque demande ; montrer une erreur si la lecture échoue. Aucun ressenti n’est inventé, aucun choix explicite n’est remplacé.
