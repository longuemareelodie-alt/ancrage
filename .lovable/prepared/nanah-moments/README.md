# « Mes petits moments » — prêt à appliquer (non appliqué)

1. Après autorisation explicite : appliquer `nanah-moments-01-v2-proposition.sql`
   (dans les fichiers du projet, dossier `validations/`) par l'outil de migration.
2. Une fois les types régénérés : `bash .lovable/prepared/nanah-moments/appliquer.sh`
3. Contrôle des types et tests. Pas de publication sans accord séparé.

`app/` : `personalContext.ts`, `MesBadges.tsx`, `Aujourdhui.tsx`, `MoiEmotions.tsx` et leurs tests.
`Checkin.tsx` est exclu : aucun parcours ne l'affiche (`/checkin` renvoie vers `/moi/emotions`).
