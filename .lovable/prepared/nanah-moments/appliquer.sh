#!/usr/bin/env bash
# À lancer seulement après la migration V2 autorisée. Ne publie rien.
set -euo pipefail
cd "$(dirname "$0")/../../.."
D=.lovable/prepared/nanah-moments
T=src/integrations/supabase/types.ts
grep -q device_timezone "$T" && grep -q sync_gentle_moments "$T" ||
  { echo "Arrêt : migration V2 non détectée, rien n'est copié." >&2; exit 1; }
sha256sum -c --quiet "$D/ORIGINAUX.sha256" ||
  { echo "Arrêt : un fichier a changé depuis la préparation, rien n'est copié." >&2; exit 1; }
cp -r "$D/app/src/." src/
echo "Fichiers intégrés."
