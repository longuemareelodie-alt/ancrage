import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
// Nanãh has no paid referral programme. Financial history remains untouched.
Deno.serve((req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  return new Response(JSON.stringify({ error: "affiliation_discontinued" }), {
    status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
