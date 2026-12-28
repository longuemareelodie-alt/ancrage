import { supabase } from "@/integrations/supabase/client";

/**
 * Liens de partage d'une ordonnance : à durée limitée et désactivables. Seule
 * l'empreinte du jeton est enregistrée ; le lien complet n'existe que chez la
 * personne qui l'a copié. Le jeton voyage après « # », jamais dans les journaux.
 */
export type ShareLink = { id: string; expires_at: string; created_at: string };

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export const sha256Hex = async (value: string): Promise<string> =>
  hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));

export async function createShareLink(userId: string, documentId: string, seconds: number) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = new Date(Date.now() + seconds * 1000);
  const { error } = await supabase.from("document_share_links").insert({
    user_id: userId,
    document_id: documentId,
    token_hash: await sha256Hex(token),
    expires_at: expiresAt.toISOString(),
  });
  if (error) throw error;
  return { url: `${window.location.origin}/document-partage#${token}`, expiresAt };
}

export async function listActiveShareLinks(documentId: string): Promise<ShareLink[]> {
  const { data, error } = await supabase
    .from("document_share_links")
    .select("id, expires_at, created_at")
    .eq("document_id", documentId)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function revokeShareLink(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("document_share_links")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("not_revoked");
}
