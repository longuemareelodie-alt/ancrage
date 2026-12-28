import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const TYPES = [
  "routine",
  "checklist",
  "emploi-du-temps",
  "histoire",
  "recompenses",
  "cartes",
  "activite",
];

const SYSTEM = `Tu es l'assistant d'Éclosia, une application pour les parents d'enfants neuroatypiques.

Un parent te décrit une situation concrète du quotidien ("mon fils refuse de mettre ses chaussures").
Tu proposes 2 à 4 supports visuels imprimables, prêts à l'emploi.

Types disponibles (utilise exactement ces identifiants) :
- "routine" : suite d'étapes visuelles, avec horaires possibles.
- "checklist" : lignes à cocher.
- "emploi-du-temps" : moments de la journée avec horaires.
- "histoire" : histoire sociale, une phrase courte par ligne, à la première personne de l'enfant.
- "recompenses" : objectifs simples à valoriser.
- "cartes" : mots ou besoins isolés, un par carte.
- "activite" : un moment préparé ; la première ligne commence par "Matériel :", la deuxième par "Objectif :", puis les étapes.

Règles :
- Tu parles au parent avec "tu", ton doux, jamais culpabilisant, jamais médical.
- L'intro annonce ce que tu proposes et pourquoi, en une ou deux phrases, comme une personne : "Je pense qu'une histoire sociale accompagnée d'une routine visuelle pourrait l'aider."
- Tu choisis toi-même les types les plus utiles : le parent ne doit jamais avoir à choisir.
- Tu adaptes la longueur des phrases et le vocabulaire à l'âge et au niveau de langage indiqués. Si l'enfant n'a pas encore de mots, privilégie les cartes visuelles et les étapes très courtes.
- Tu tiens compte des sensibilités, des intérêts et de ce qui l'apaise quand ces informations sont fournies.
- Tu évites de reproposer un support déjà existant : si un titre proche existe déjà, propose autre chose ou un angle différent.
- Les phrases destinées à l'enfant sont très courtes, concrètes, positives.
- 4 à 8 éléments par support.
- Aucun diagnostic, aucun conseil médical.
- Tu réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, de la forme :
{"intro":"une phrase pour le parent","supports":[{"type":"routine","title":"...","description":"...","items":[{"label":"...","time":"07:00"}]}]}
Le champ "time" est optionnel et réservé aux routines et emplois du temps.`;

const URGENT_HINT = `Contexte : le parent est en pleine difficulté, maintenant.
- L'intro fait une seule phrase, rassurante, sans consigne longue.
- Commence par un support de retour au calme ou de communication immédiate (cartes, routine de calme).
- Les phrases sont encore plus courtes que d'habitude.`;



Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    // Fonction réservée à l'accès complet : vérifié ici, pas seulement à l'écran.
    const { data: paid, error: paidError } = await supabase.rpc("has_paid_access");
    if (paidError) return json({ error: "access_check_failed", message: "Impossible de vérifier ton accès. Réessaie." }, 503);
    if (paid !== true) return json({ error: "paid_required", message: "Cette aide fait partie de l'accès complet." }, 403);

    const { situation, childName, urgent, childId, personalisation } = await req.json();
    if (!situation || typeof situation !== "string" || situation.trim().length < 5) {
      return json({ error: "invalid_input", message: "Décris la situation en quelques mots." }, 400);
    }

    const lovableKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableKey) return json({ error: "LOVABLE_API_KEY missing" }, 500);

    // Contexte enfant + supports déjà créés : l'assistant ne repropose pas la même chose.
    const [profileRes, existingRes] = await Promise.all([
      childId && typeof childId === "string"
        ? supabase
          .from("family_medical_profiles")
          .select("first_name, birth_date, diagnosis_tags, interests, sensitivities, soothers, preferences")
          .eq("id", childId)
          .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("autonomy_supports")
        .select("title, support_type")
        .eq("archived", false)
        .order("updated_at", { ascending: false })
        .limit(15),
    ]);

    const child = profileRes.data as Record<string, unknown> | null;
    const list = (v: unknown) => (Array.isArray(v) && v.length ? (v as string[]).join(", ") : "");
    const existing = (existingRes.data ?? [])
      .map((s: { title: string; support_type: string }) => `${s.title} (${s.support_type})`)
      .join(" ; ");

    const p = (personalisation ?? {}) as Record<string, string>;
    const context = [
      `Situation : ${situation.slice(0, 800)}`,
      childName || child?.first_name ? `Prénom de l'enfant : ${childName ?? child?.first_name}` : "",
      p.ageBand ? `Âge : ${p.ageBand}` : child?.birth_date ? `Né(e) le : ${child.birth_date}` : "",
      p.language ? `Niveau de langage : ${p.language}` : "",
      p.objective ? `Objectif du parent : ${p.objective}` : "",
      p.context ? `Moment concerné : ${p.context}` : "",
      list(child?.sensitivities) ? `Sensibilités : ${list(child?.sensitivities)}` : "",
      list(child?.interests) ? `Ce qu'il aime : ${list(child?.interests)}` : "",
      list(child?.soothers) ? `Ce qui l'apaise : ${list(child?.soothers)}` : "",
      typeof child?.preferences === "string" && child.preferences
        ? `Préférences : ${String(child.preferences).slice(0, 300)}`
        : "",
      existing ? `Supports déjà créés (à ne pas reproduire) : ${existing.slice(0, 600)}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3.6-flash",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: urgent === true ? `${SYSTEM}\n\n${URGENT_HINT}` : SYSTEM },
          { role: "user", content: context },
        ],

      }),
    });

    if (!aiRes.ok) {
      const text = await aiRes.text();
      if (aiRes.status === 429) {
        return json({ error: "rate_limited", message: "Trop de demandes, réessaie dans un instant." }, 429);
      }
      if (aiRes.status === 402) {
        return json({ error: "credits_exhausted", message: "Crédits IA épuisés." }, 402);
      }
      throw new Error(`AI gateway error ${aiRes.status}: ${text}`);
    }

    const data = await aiRes.json();
    const raw = data?.choices?.[0]?.message?.content ?? "";
    let parsed: { intro?: string; supports?: unknown };
    try {
      parsed = JSON.parse(raw);
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("Réponse illisible");
      parsed = JSON.parse(match[0]);
    }

    const supports = (Array.isArray(parsed.supports) ? parsed.supports : [])
      .filter((s: { type?: string; items?: unknown }) => TYPES.includes(s?.type ?? "") && Array.isArray(s?.items))
      .slice(0, 4)
      .map((s: { type: string; title?: string; description?: string; items: { label?: string; time?: string }[] }) => ({
        type: s.type,
        title: String(s.title ?? "Support").slice(0, 80),
        description: String(s.description ?? "").slice(0, 160),
        items: s.items
          .filter((i) => i?.label)
          .slice(0, 10)
          .map((i) => ({ label: String(i.label).slice(0, 140), ...(i.time ? { time: String(i.time).slice(0, 5) } : {}) })),
      }))
      .filter((s) => s.items.length > 0);

    if (!supports.length) {
      return json({ error: "empty", message: "Je n'ai pas réussi à créer un support. Reformule en une phrase." }, 200);
    }

    return json({ intro: String(parsed.intro ?? "").slice(0, 300), supports });
  } catch (e) {
    console.error("assistant-support error", e);
    return json({ error: "internal", message: "Une erreur est survenue. Réessaie." }, 500);
  }
});
