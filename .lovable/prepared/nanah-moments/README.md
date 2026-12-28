# Nanãh — « Mes petits moments » : intégration prête, non appliquée (28/12/2026)

Rien n'est branché sur l'application, aucune migration n'a été lancée, aucune donnée réelle
n'a été modifiée, rien n'est publié. La récupération des anciens moments locaux n'est pas incluse.

## Fichiers à intégrer (`app/`, mêmes chemins que dans le projet)

| Fichier | Changement |
|---|---|
| `src/lib/personalContext.ts` | Section des moments : le recalcul est remplacé par la synchronisation puis la lecture de `user_badges` (dix clés). Contrôle que la session est celle du `userId`, avant et après la lecture. `deviceTimeZone()`. |
| `src/pages/moi/MesBadges.tsx` | Affiche l'historique confirmé. Synchronisation incomplète ou actualisation en échec : avertissement et « Réessayer », moments confirmés conservés, jamais de faux « zéro ». |
| `src/pages/Aujourdhui.tsx` | Envoie `device_timezone`. Échec d'enregistrement annoncé, pas de « C'est noté ». |
| `src/pages/moi/MoiEmotions.tsx` | Idem. |
| `src/pages/Checkin.tsx` | Idem pour ses deux points. La reprise après paiement garde le choix en attente si elle échoue. |
| `src/test/gentleMoments.test.tsx` | Nouveau : 23 tests. |
| `src/lib/personalContext.test.ts` | Retrait du seul test de l'ancien recalcul. |

Les cinq anciens badges ne sont ni lus par cet écran, ni modifiés.

## Ordre d'intégration (après autorisation explicite)

1. Appliquer le script V2 validé `nanah-moments-01-v2-proposition.sql` par l'outil de migration.
2. Laisser l'outil régénérer les types.
3. Vérifier que les originaux n'ont pas bougé : `sha256sum -c .lovable/prepared/nanah-moments/ORIGINAUX.sha256`.
   En cas d'écart, reporter les changements à la main au lieu d'écraser.
4. Copier `app/src/` sur `src/`, lancer le contrôle des types et les tests.
5. Publication : décision séparée. L'affichage durable n'existe en ligne qu'après elle.

## Blocages et limites

- **Migration non autorisée.** Sans elle, les quatre enregistrements de ressentis échouent avec ces
  fichiers (vérifié sur base jetable) : ne jamais les intégrer avant.
- Avant la migration, le contrôle des types signale une erreur (`sync_gentle_moments` inconnu).
- `Checkin.tsx` n'est plus accessible (`/checkin` renvoie vers « Mes émotions ») : en pratique, deux points
  d'enregistrement sont actifs, « Aujourd'hui » et « Mes émotions ».
- La petite carte de célébration reste liée à la mémoire de l'appareil (hors périmètre, inchangée).
- Non testé : l'outil de migration réel, la base réelle, un téléphone réel.

## Tests exécutés (copie séparée du projet)

- Contrôle des types : réussi avec les types attendus après migration (ajoutés à la main dans la copie).
- `gentleMoments` 23/23, `personalContext` 7/7, `helpNowFeelings` 11/11, `dailyCompletion` 5/5 en UTC.
  En heure de Paris, 4/5 : un ancien test de statistiques suppose l'UTC (antérieur, non lié).
- Intégration (`integration/`) : écrans préparés → PostgREST → PostgreSQL 17 jetable, données inventées.
  Avant migration 5/5, après migration V2 7/7. Session et écrans annexes simulés.
