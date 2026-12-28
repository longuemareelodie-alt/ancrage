import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const json = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const mollieKey = Deno.env.get("MOLLIE_API_KEY");
    if (!mollieKey) return json({ error: "Server config error" }, 500);

    const url = new URL(req.url);
    let paymentId = url.searchParams.get("paymentId");
    if (!paymentId && (req.method === "POST")) {
      try {
        const body = await req.json();
        if (typeof body?.paymentId === "string") paymentId = body.paymentId;
      } catch { /* ignore */ }
    }

    if (!paymentId || !/^tr_[A-Za-z0-9]+$/.test(paymentId)) {
      return json({ error: "invalid_payment_id" }, 400);
    }

    // Seuls les paiements créés par cette appli peuvent être consultés.
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: known, error: knownError } = await db
      .from("premium_activation_log")
      .select("payment_id")
      .eq("payment_id", paymentId)
      // La ligne du devis change de « source » quand la confirmation la reprend :
      // on la reconnaît à son devis, sinon un paiement confirmé devient introuvable.
      .eq("raw->>quote_version", "1")
      .limit(1);
    if (knownError) return json({ error: "lookup_unavailable" }, 503);
    if (!known?.length) return json({ error: "payment_not_found" }, 404);

    const res = await fetch(`https://api.mollie.com/v2/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${mollieKey}` },
    });
    const data = await res.json();
    if (!res.ok) {
      console.error("Mollie GET payment failed:", res.status);
      return json({ error: "mollie_lookup_failed" }, 502);
    }

    // L'écran de retour n'a besoin que de l'état : ni montant ni email.
    // open | pending | paid | canceled | failed | expired | authorized
    return json({ id: data.id, status: data.status });
  } catch (e) {
    console.error("check-mollie-payment error:", (e as Error)?.message);
    return json({ error: "internal_error" }, 500);
  }
});
