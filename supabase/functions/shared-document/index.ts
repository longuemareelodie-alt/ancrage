import { createClient } from "npm:@supabase/supabase-js@2.49.4";

// Ouvre une ordonnance partagée par sa propriétaire, sans compte. L'appel est
// vérifié à chaque fois : jeton connu, non expiré, non désactivé, et document
// toujours présent chez la personne qui a créé le lien.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Expose-Headers": "x-file-name",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const sha256Hex = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const body = await req.json().catch(() => null);
    const token = body?.token;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return json({ error: "invalid_link" }, 404);

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: link, error: linkError } = await db
      .from("document_share_links")
      .select("user_id, document_id, expires_at, revoked_at")
      .eq("token_hash", await sha256Hex(token))
      .maybeSingle();
    if (linkError) return json({ error: "unavailable" }, 503);
    if (!link || link.revoked_at || new Date(link.expires_at).getTime() <= Date.now()) {
      return json({ error: "invalid_link" }, 404);
    }

    const { data: doc, error: docError } = await db
      .from("family_medical_documents")
      .select("storage_path, file_name, mime_type")
      .eq("id", link.document_id)
      .eq("user_id", link.user_id)
      .maybeSingle();
    if (docError) return json({ error: "unavailable" }, 503);
    // Le fichier doit se trouver dans le dossier de la personne qui partage.
    if (!doc || !doc.storage_path.startsWith(`${link.user_id}/`)) return json({ error: "invalid_link" }, 404);

    const { data: file, error: fileError } = await db.storage.from("family-medical-docs").download(doc.storage_path);
    if (fileError || !file) return json({ error: "invalid_link" }, 404);

    return new Response(file, {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "attachment",
        "Cache-Control": "no-store",
        "X-File-Name": encodeURIComponent(doc.file_name),
      },
    });
  } catch (e) {
    console.error("shared-document error:", e instanceof Error ? e.name : "unknown");
    return json({ error: "internal" }, 500);
  }
});
