import { isAllowedPushEndpoint } from "../_shared/pushEndpoint.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { redactEmailsAndUrls } from "../_shared/redact.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const VAPID_PUBLIC_KEY = "BNjoAzMxuUV7iQ-jMeEh32HHGoBtB2iIeEMWi1ubXkaJbTA3AKKBo7BW7Xie9dcD0mzPMH1h2Prg7-TLoSWvYvc";

// ─── NON-PREMIUM: emotional pain + curiosity → conversion ───
const nonPremiumMessages = [
  "Tu fais semblant d'aller bien… mais ton corps sait.",
  "Tu pourrais te sentir différente aujourd'hui.",
  "Ce que tu ressens a une explication… mais tu ne la connais pas encore.",
  "Ton corps te parle. Est-ce que tu l'écoutes ?",
  "Il y a une raison à ce que tu ressens. Tu veux la comprendre ?",
  "Et si ce n'était pas juste du stress… mais autre chose ?",
  "Tu mérites mieux que tenir. Tu mérites comprendre.",
  "30 secondes. C'est tout ce qu'il faut pour commencer à changer.",
];

const nonPremiumReactivation = [
  "Ça fait un moment… ton corps n'a pas oublié.",
  "Tu as disparu. Mais ce que tu ressens, non.",
  "Une journée sans check-in, c'est ok. Mais ton système nerveux attend.",
  "Tu es revenue. C'est déjà un acte de courage.",
];

// ─── PREMIUM: emotional support + retention ───
const premiumMorning = [
  "Et si aujourd'hui tu t'écoutais 2 minutes ?",
  "Ton corps mérite une pause aujourd'hui.",
  "Bonjour 💛 Comment tu te sens ce matin ?",
  "Chaque matin est un nouveau départ. Check-in ?",
  "Ton système nerveux se souvient. Prends un instant.",
  "Avant de courir, pose-toi 30 secondes.",
];

const premiumEvening = [
  "Tu as tenu aujourd'hui. Et c'est déjà énorme.",
  "Tu avances plus que tu ne le crois.",
  "La journée touche à sa fin. Tu mérites ce calme.",
  "Ton check-in du soir t'attend. 30 secondes pour toi. 💛",
  "Avant de dormir, écoute ce que ton corps dit.",
  "Tu as traversé cette journée. Bravo.",
];

const premiumEncouragement = [
  "Tu es régulière. Ton système nerveux te remercie. 💛",
  "3 jours de suite. Tu construis quelque chose.",
  "Tu prends soin de toi. C'est rare et précieux.",
  "Ton engagement change ta régulation. Continue.",
];

const premiumReactivation = [
  "Tu nous manques. Ton corps aussi a besoin de toi.",
  "Ça fait un moment. Un check-in rapide ?",
  "Pas de pression. Juste 30 secondes pour toi.",
  "Tu as le droit de revenir doucement.",
];

// ─── EMOTION-SPECIFIC messages ───
const emotionResponses: Record<string, { morning: string[]; evening: string[] }> = {
  anxieuse: {
    morning: ["Hier tu étais anxieuse. Ce matin, respire avant tout.", "L'anxiété revient souvent le matin. 4 sec inspire, 6 sec expire."],
    evening: ["Si l'anxiété est encore là ce soir… elle partira. Respire.", "Ton système nerveux peut redescendre. Laisse-le."],
  },
  epuisee: {
    morning: ["Tu étais épuisée. Ce matin, main sur le cœur avant de commencer.", "Ton corps demande du repos. Écoute-le aujourd'hui."],
    evening: ["L'épuisement ne se règle pas en une nuit. Mais tu fais le travail.", "Demain sera différent. Ce soir, repose-toi."],
  },
  triste: {
    morning: ["La tristesse était là hier. Elle a le droit d'exister encore.", "Ce matin, sois douce avec toi."],
    evening: ["Si la tristesse est encore là… c'est ok. Tu la traverses.", "Tu n'as pas à aller bien ce soir. Juste à être là."],
  },
  colere: {
    morning: ["La colère d'hier protège une blessure. Sois curieuse.", "Ce matin, serre et relâche tes poings. Libère."],
    evening: ["Ta colère est légitime. Ce soir, laisse-la se poser.", "La colère fatigue le corps. Respire longuement."],
  },
  submergee: {
    morning: ["Tu étais submergée. Ce matin, une seule chose à la fois.", "Pose tes pieds au sol. Tu es là. C'est suffisant."],
    evening: ["La vague est passée. Tu es toujours debout.", "Être submergée, c'est humain. Tu gères mieux que tu ne crois."],
  },
  survie: {
    morning: ["Mode survie hier. Ce matin, expire 8 secondes. Doucement.", "Tu fonctionnes en pilote automatique. Reviens à toi."],
    evening: ["Tu as survécu à cette journée. C'est énorme.", "Ton système peut redescendre ce soir. Laisse-le."],
  },
  surmenage: {
    morning: ["Surmenage mental hier. Ce matin, ne réfléchis pas. Respire.", "Ton cerveau tournait en boucle. Aujourd'hui, une pensée à la fois."],
    evening: ["Les pensées tournent encore ? Écris-en 3 et pose le téléphone.", "Tu ne trouveras pas la réponse ce soir. Repose ton mental."],
  },
  vide: {
    morning: ["Le vide est un signal, pas un échec. Ce matin, touche quelque chose.", "Tu es en mode protection. C'est ok. Reviens doucement."],
    evening: ["Si tu te sens vide ce soir, passe tes mains sous l'eau froide.", "Le vide passera. Tu es en train de te reconstruire."],
  },
  perdue: {
    morning: ["Tu te sentais perdue. Ce matin, une seule intention suffit.", "Le brouillard se lève. Doucement."],
    evening: ["Tu n'as pas besoin de tout comprendre ce soir.", "Être perdue, c'est temporaire. Tu retrouves ton chemin."],
  },
  oppressee: {
    morning: ["L'oppression était là. Ce matin, ouvre les bras. Prends de la place.", "Ton corps a besoin d'espace. Étire-toi."],
    evening: ["La pression peut redescendre ce soir. Respire profondément.", "Tu as le droit de prendre de la place. Toujours."],
  },
  // Positive emotions — reinforcement
  calme: {
    morning: ["Tu étais calme hier. Ancre ce ressenti ce matin. 💛", "Le calme revient. Tu le crées."],
    evening: ["Le calme t'appartient. Savoure-le ce soir.", "Ton système nerveux se régule. Continue."],
  },
  fiere: {
    morning: ["Tu étais fière de toi. Ce matin, rappelle-toi pourquoi.", "Bravo pour hier. Aujourd'hui aussi, tu peux."],
    evening: ["Tu as le droit d'être fière. Encore ce soir.", "Ce que tu as fait compte. Vraiment."],
  },
  stable: {
    morning: ["La stabilité d'hier est un cadeau. Ancre-la aujourd'hui.", "Tu es au centre. Reste là."],
    evening: ["Stable ce soir. C'est exactement là où tu dois être.", "Ton équilibre se construit jour après jour."],
  },
};

function pick(arr: string[]): string {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ─── Web Push (RFC 8291 aes128gcm + RFC 8292 VAPID) ───
const b64url = (u: Uint8Array) =>
  btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => {
  const v = s.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(v + "=".repeat((4 - (v.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, len * 8));
}

/** Chiffre le contenu pour l'appareil (exporté pour les tests). */
export async function encryptPayload(p256dh: string, authSecret: string, payload: string) {
  const uaPublic = fromB64url(p256dh);
  const auth = fromB64url(authSecret);
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, local.privateKey, 256));
  const enc = new TextEncoder();
  const ikm = await hkdf(auth, shared, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const plain = concat(enc.encode(payload), new Uint8Array([2]));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, plain));
  const rs = new Uint8Array([0, 0, 0x10, 0]); // 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

async function sendWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: string,
  vapidPrivateKey: string,
): Promise<number> {
  if (!isAllowedPushEndpoint(subscription.endpoint)) {
    throw new Error("push endpoint not allowed");
  }
  const url = new URL(subscription.endpoint);
  const enc = new TextEncoder();
  const header = b64url(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const now = Math.floor(Date.now() / 1000);
  const claims = b64url(enc.encode(JSON.stringify({
    aud: `${url.protocol}//${url.host}`,
    exp: now + 12 * 3600,
    sub: "mailto:contact@digitalmamanlibre.com",
  })));
  const unsigned = `${header}.${claims}`;
  const pub = fromB64url(VAPID_PUBLIC_KEY);
  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    {
      kty: "EC", crv: "P-256", ext: true,
      d: b64url(decodeVapidPrivateKey(vapidPrivateKey)),
      x: b64url(pub.slice(1, 33)),
      y: b64url(pub.slice(33, 65)),
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cryptoKey, enc.encode(unsigned)));
  const body = await encryptPayload(subscription.p256dh, subscription.auth, payload);

  const response = await fetch(subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: `vapid t=${unsigned}.${b64url(sig)}, k=${VAPID_PUBLIC_KEY}`,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
      Urgency: "normal",
    },
    body,
    redirect: "manual",
  });
  await response.body?.cancel();
  return response.status;
}

function decodeVapidPrivateKey(input: string): Uint8Array {
  let v = input.trim().replace(/^["']|["']$/g, "").trim();
  if (v.startsWith("{")) {
    try { v = String(JSON.parse(v).d ?? v); } catch { /* keep */ }
  }
  if (/^[0-9a-fA-F]{64}$/.test(v)) {
    return Uint8Array.from(v.match(/../g)!.map((h) => parseInt(h, 16)));
  }
  v = v.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")
    .replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  v += "=".repeat((4 - (v.length % 4)) % 4);
  const bytes = Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
  if (bytes.length === 32) return bytes;
  // PKCS8 / SEC1 DER: take the 32-byte scalar after 0x04 0x20
  for (let i = 0; i < bytes.length - 33; i++) {
    if (bytes[i] === 0x04 && bytes[i + 1] === 0x20) return bytes.slice(i + 2, i + 34);
  }
  throw new Error(`VAPID_PRIVATE_KEY invalid (decoded ${bytes.length} bytes, expected 32)`);
}

async function convertRawToP8(raw: Uint8Array): Promise<ArrayBuffer> {
  const minPrefix = new Uint8Array([
    0x30, 0x41, 0x02, 0x01, 0x00, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86,
    0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d,
    0x03, 0x01, 0x07, 0x04, 0x27, 0x30, 0x25, 0x02, 0x01, 0x01, 0x04, 0x20,
  ]);
  const result = new Uint8Array(minPrefix.length + raw.length);
  result.set(minPrefix);
  result.set(raw, minPrefix.length);
  return result.buffer;
}

// ─── Préférences parent : contrôle total, jamais d'interruption inutile ───
interface NotificationPrefs {
  routine_reminders: boolean;
  emotion_reminders: boolean;
  morning_time: string;
  evening_time: string;
  quiet_start: string;
  quiet_end: string;
  timezone: string;
  max_per_day: number;
  last_sent_at: string | null;
  sent_today: number;
  sent_today_date: string | null;
}

const DEFAULT_PREFS: NotificationPrefs = {
  routine_reminders: true,
  emotion_reminders: true,
  morning_time: "08:30",
  evening_time: "20:30",
  quiet_start: "21:30",
  quiet_end: "07:30",
  timezone: "Europe/Paris",
  max_per_day: 2,
  last_sent_at: null,
  sent_today: 0,
  sent_today_date: null,
};

/** Écart minimal entre deux notifications, quoi qu'il arrive (heures). */
const MIN_GAP_HOURS = 5;
/** Tolérance autour de l'heure choisie (minutes). */
const WINDOW_MINUTES = 60;

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":");
  return Number(h) * 60 + Number(m ?? 0);
}

/** Heure locale du parent (minutes depuis minuit) + date locale ISO. */
function localNow(timezone: string): { minutes: number; date: string } {
  const now = new Date();
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(now);
  }
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return {
    minutes: Number(hour) * 60 + Number(get("minute")),
    date: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

/** Plage de silence, y compris quand elle passe minuit (21h30 → 7h30). */
function inQuietHours(minutes: number, start: string, end: string): boolean {
  const s = toMinutes(start);
  const e = toMinutes(end);
  return s <= e ? minutes >= s && minutes < e : minutes >= s || minutes < e;
}

/**
 * Décide si on a le droit d'envoyer maintenant.
 * On préfère TOUJOURS ne rien envoyer plutôt que déranger au mauvais moment.
 */
function shouldSend(
  prefs: NotificationPrefs,
  type: "morning" | "evening",
): { ok: boolean; reason?: string } {
  if (!prefs.routine_reminders && !prefs.emotion_reminders) {
    return { ok: false, reason: "all_disabled" };
  }
  if (prefs.max_per_day <= 0) return { ok: false, reason: "max_per_day_zero" };

  const { minutes, date } = localNow(prefs.timezone);

  if (inQuietHours(minutes, prefs.quiet_start, prefs.quiet_end)) {
    return { ok: false, reason: "quiet_hours" };
  }

  const target = toMinutes(type === "evening" ? prefs.evening_time : prefs.morning_time);
  if (Math.abs(minutes - target) > WINDOW_MINUTES) {
    return { ok: false, reason: "outside_window" };
  }

  const usedToday = prefs.sent_today_date === date ? prefs.sent_today : 0;
  if (usedToday >= prefs.max_per_day) return { ok: false, reason: "daily_cap" };

  if (prefs.last_sent_at) {
    const gapHours = (Date.now() - new Date(prefs.last_sent_at).getTime()) / 3_600_000;
    if (gapHours < MIN_GAP_HOURS) return { ok: false, reason: "too_soon" };
  }

  return { ok: true };
}

// ─── Messages doux : routines & émotion du jour ───
// Jamais « tu as oublié », jamais « tu es en retard ».
const routineReminders = [
  "💛 Tu peux reprendre cette routine quand tu seras prête.",
  "🌸 Une petite étape aujourd'hui suffit.",
  "✨ La routine est là quand tu veux, sans pression.",
  "💛 Tu fais déjà beaucoup. La routine t'attend, tranquillement.",
];

const emotionReminders = [
  "🌸 Comment tu te sens, là, maintenant ?",
  "💛 Deux mots sur ton humeur, si tu en as envie.",
  "✨ Tu peux déposer ton émotion du jour en 10 secondes.",
  "🌸 Rien à réussir : juste nommer ce que tu ressens.",
];

/** Choisit le rappel selon ce que le parent a activé. */
function buildGentleNotification(
  prefs: NotificationPrefs,
  type: "morning" | "evening",
): { title: string; body: string; url: string } | null {
  const kinds: Array<"routine" | "emotion"> = [];
  if (prefs.routine_reminders) kinds.push("routine");
  if (prefs.emotion_reminders) kinds.push("emotion");
  if (!kinds.length) return null;

  // Le matin on propose la routine, le soir l'émotion — si les deux sont actifs.
  const preferred = type === "morning" ? "routine" : "emotion";
  const kind = kinds.includes(preferred) ? preferred : kinds[0];

  return kind === "routine"
    ? { title: "Éclosia", body: pick(routineReminders), url: "/aujourdhui" }
    : { title: "Éclosia", body: pick(emotionReminders), url: "/checkin" };
}

// ─── Determine user context & pick message ───
interface UserContext {
  isPremium: boolean;
  lastEmotion: string | null;
  lastCheckinDate: string | null;
  type: "morning" | "evening";
}


function buildNotification(ctx: UserContext): { title: string; body: string; url: string } {
  const now = new Date();
  const hoursSinceCheckin = ctx.lastCheckinDate
    ? (now.getTime() - new Date(ctx.lastCheckinDate).getTime()) / (1000 * 60 * 60)
    : Infinity;

  const isInactive = hoursSinceCheckin > 24;
  const isActive = hoursSinceCheckin < 12;
  const checkedToday = ctx.lastCheckinDate === now.toISOString().split("T")[0];

  // ─── NON-PREMIUM ───
  if (!ctx.isPremium) {
    let body: string;
    if (isInactive) {
      body = pick(nonPremiumReactivation);
    } else {
      body = pick(nonPremiumMessages);
    }
    return {
      title: "Eclosia",
      body: body + "\n→ Accède à la suite dans Eclosia",
      url: "/aller-plus-loin",
    };
  }

  // ─── PREMIUM ───
  // 1. Emotion-specific (if checked today and we have emotion data)
  if (checkedToday && ctx.lastEmotion && emotionResponses[ctx.lastEmotion]) {
    const emotionMsgs = emotionResponses[ctx.lastEmotion];
    const msgs = ctx.type === "evening" ? emotionMsgs.evening : emotionMsgs.morning;
    return { title: "Eclosia 💛", body: pick(msgs), url: "/checkin" };
  }

  // 2. Inactive > 24h → reactivation
  if (isInactive) {
    return { title: "Eclosia 💛", body: pick(premiumReactivation), url: "/checkin" };
  }

  // 3. Active user → encouragement (30% chance) or regular message
  if (isActive && Math.random() < 0.3) {
    return { title: "Eclosia 💛", body: pick(premiumEncouragement), url: "/checkin" };
  }

  // 4. Regular time-based message
  const body = ctx.type === "evening" ? pick(premiumEvening) : pick(premiumMorning);
  return { title: "Eclosia 💛", body, url: "/checkin" };
}

// ─── Main handler ───
function callerIsServiceRole(authHeader: string | null): boolean {
  if (!authHeader) return false;
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  return !!key && token === key;
}

async function callerHasCronToken(token: string | null): Promise<boolean> {
  if (!token) return false;
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data } = await db.from("internal_cron_tokens").select("token").eq("name", "push-notifications").maybeSingle();
  return !!data?.token && data.token === token;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Restrict to internal callers only (cron job + server-side edge functions).
  if (
    !callerIsServiceRole(req.headers.get("Authorization")) &&
    !(await callerHasCronToken(req.headers.get("x-cron-token")))
  ) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY_V2");
    if (!vapidPrivateKey) {
      return new Response(JSON.stringify({ error: "VAPID key not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    try {
      decodeVapidPrivateKey(vapidPrivateKey);
    } catch (e) {
      console.error("VAPID_PRIVATE_KEY unreadable:", (e as Error).message);
      return new Response(JSON.stringify({ error: "VAPID key invalid" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { type = "morning", dry_run = false, test_subscription_id } = await req.json().catch(() => ({ type: "morning" }));

    // Test interne : un seul appareil, message fixe, sans toucher aux préférences.
    if (typeof test_subscription_id === "string") {
      const { data: sub } = await supabase
        .from("push_subscriptions")
        .select("endpoint, p256dh, auth")
        .eq("id", test_subscription_id)
        .maybeSingle();
      if (!sub) {
        return new Response(JSON.stringify({ error: "not found" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const status = await sendWebPush(
        sub,
        JSON.stringify({ title: "Éclosia", body: "Test : tes notifications fonctionnent 🌸", url: "/" }),
        vapidPrivateKey,
      );
      return new Response(JSON.stringify({ test_status: status }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch subscriptions
    const { data: subscriptions } = await supabase
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth, user_id");

    if (!subscriptions?.length) {
      return new Response(JSON.stringify({ sent: 0, details: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch profiles with emotion context
    const userIds = [...new Set(subscriptions.map((s: any) => s.user_id))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, is_premium, last_emotion, last_checkin_date")
      .in("user_id", userIds);

    const profileMap = new Map(
      profiles?.map((p: any) => [p.user_id, p]) || [],
    );

    // Préférences de notification : contrôle utilisateur + horaires respectés.
    const { data: prefsRows } = await supabase
      .from("notification_preferences")
      .select(
        "user_id, routine_reminders, emotion_reminders, morning_time, evening_time, quiet_start, quiet_end, timezone, max_per_day, last_sent_at, sent_today, sent_today_date",
      )
      .in("user_id", userIds);

    const prefsMap = new Map(prefsRows?.map((p: any) => [p.user_id, p]) || []);

    let sent = 0;
    let failed = 0;
    let skipped = 0;
    // Un seul envoi par parent, même s'il a plusieurs appareils enregistrés.
    const notifiedUsers = new Set<string>();

    for (const sub of subscriptions) {
      const profile = profileMap.get(sub.user_id) || {};
      const prefs: NotificationPrefs = {
        ...DEFAULT_PREFS,
        ...(prefsMap.get(sub.user_id) || {}),
      };

      if (notifiedUsers.has(sub.user_id)) {
        skipped++;
        continue;
      }

      const verdict = shouldSend(prefs, type as "morning" | "evening");
      if (!verdict.ok) {
        skipped++;
        continue;
      }

      const ctx: UserContext = {
        isPremium: profile.is_premium ?? false,
        lastEmotion: profile.last_emotion ?? null,
        lastCheckinDate: profile.last_checkin_date ?? null,
        type: type as "morning" | "evening",
      };

      // Les rappels doux (routine / émotion) sont prioritaires pour les
      // parents abonnés ; le message historique reste pour les autres.
      const notification =
        (ctx.isPremium ? buildGentleNotification(prefs, ctx.type) : null) ??
        buildNotification(ctx);

      try {
        if (dry_run) {
          // Test sans envoi : on chiffre seulement pour valider la chaîne.
          await encryptPayload(sub.p256dh, sub.auth, JSON.stringify(notification));
          skipped++;
          continue;
        }
        const status = await sendWebPush(
          { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
          JSON.stringify(notification),
          vapidPrivateKey,
        );
        // Abonnement expiré ou créé avec l'ancienne clé : on le retire.
        if (status === 403 || status === 404 || status === 410) {
          await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        }
        const ok = status >= 200 && status < 300;
        if (ok) {
          sent++;
          notifiedUsers.add(sub.user_id);
          const today = localNow(prefs.timezone).date;
          const usedToday = prefs.sent_today_date === today ? prefs.sent_today : 0;
          await supabase.from("notification_preferences").upsert(
            {
              user_id: sub.user_id,
              last_sent_at: new Date().toISOString(),
              sent_today: usedToday + 1,
              sent_today_date: today,
            },
            { onConflict: "user_id" },
          );
        } else {
          failed++;
        }
      } catch (err) {
        // Les erreurs réseau recopient l'adresse de l'appareil : on la masque.
        console.error("Push failed for subscription of", sub.user_id, redactEmailsAndUrls(err instanceof Error ? err.message : String(err)));
        failed++;

      }
    }

    // Do not echo user IDs back to callers; keep response minimal.
    return new Response(
      JSON.stringify({ sent, failed, skipped, total: subscriptions.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );

  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
