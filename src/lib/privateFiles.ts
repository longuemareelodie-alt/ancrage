import { supabase } from "@/integrations/supabase/client";

/**
 * Fichiers privés (santé, photos d'enfants) : on les télécharge avec la session
 * de la personne, et la base revérifie ses droits à chaque ouverture. Aucun lien
 * temporaire n'est créé, donc retirer un accès coupe immédiatement.
 *
 * L'adresse « blob: » obtenue appartient à l'appli : seuls les images et les PDF
 * peuvent s'y afficher, tout le reste est traité comme un fichier à enregistrer.
 */
const VIEWABLE = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/heic",
  "image/heif",
]);

export const safeViewType = (type: string): string => {
  const clean = type.split(";")[0].trim().toLowerCase();
  return VIEWABLE.has(clean) ? clean : "application/octet-stream";
};

/** Adresse locale du fichier, ou null si l'accès est refusé ou le fichier absent. */
export async function openPrivateFile(bucket: string, path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(bucket).download(path);
  if (error || !data) return null;
  return URL.createObjectURL(new Blob([data], { type: safeViewType(data.type) }));
}

/** Ouvre un fichier dans un nouvel onglet ; renvoie false si l'accès est refusé. */
export async function openPrivateFileInNewTab(bucket: string, path: string, fileName: string): Promise<boolean> {
  const url = await openPrivateFile(bucket, path);
  if (!url) return false;
  clickLink(url, { newTab: true, fileName });
  return true;
}

/** Enregistre le fichier sur l'appareil ; renvoie false si l'accès est refusé. */
export async function downloadPrivateFile(bucket: string, path: string, fileName: string): Promise<boolean> {
  const url = await openPrivateFile(bucket, path);
  if (!url) return false;
  clickLink(url, { newTab: false, fileName });
  return true;
}

function clickLink(url: string, { newTab, fileName }: { newTab: boolean; fileName: string }) {
  const a = document.createElement("a");
  a.href = url;
  if (newTab) {
    a.target = "_blank";
    a.rel = "noopener";
  } else {
    a.download = fileName;
  }
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Laisse au navigateur le temps d'ouvrir le fichier avant de libérer la mémoire.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
