import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import {
  PRODUCT_CATALOG,
  ProductCatalogIntegrityError,
  assertCatalogIntegrity,
  type ProductKey,
} from "../_shared/productCatalog.ts";
import { buildPaymentQuote } from "../_shared/paymentQuote.ts";
import { redactEmails } from "../_shared/redact.ts";
import { safeRedirectUrl } from "../_shared/redirectUrl.ts";
import { guestCheckoutRefusal } from "../_shared/guestCheckout.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const jsonResponse = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// Basic email validator (RFC 5322 lite — sufficient for guest checkout)
const isValidEmail = (v: unknown): v is string =>
  typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) && v.trim().length <= 254;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Server-authoritative product catalog must match its locked fingerprint
    // before we touch Mollie. Any drift (label, amount, currency, flags)
    // refuses payment creation until the catalog and its companion test
    // (`tests/productCatalog.spec.ts`) are explicitly updated together.
    try {
      assertCatalogIntegrity();
    } catch (e) {
      if (e instanceof ProductCatalogIntegrityError) {
        console.error("[create-mollie-payment] catalog integrity violation", e.message);
        return jsonResponse(
          { error: "product_catalog_integrity_violation" },
          503,
        );
      }
      throw e;
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const serviceClient = createClient(supabaseUrl, serviceRoleKey);
    const mollieKey = Deno.env.get("MOLLIE_API_KEY");

    if (!mollieKey) {
      console.error("MOLLIE_API_KEY not set");
      return jsonResponse({ error: "Server config error" }, 500);
    }

    // Try to authenticate the caller — but auth is OPTIONAL (guest checkout allowed).
    // If no Authorization header or invalid token, we treat the call as a guest.
    let authedUser: { id: string; email: string | null } | null = null;
    const authHeader = req.headers.get("authorization");
    if (authHeader && authHeader.toLowerCase() !== "bearer ") {
      try {
        const supabase = createClient(supabaseUrl, supabaseAnonKey, {
          global: { headers: { Authorization: authHeader } },
        });
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          authedUser = { id: user.id, email: user.email ?? null };
        }
      } catch (e) {
        console.warn("Optional auth lookup failed (treating as guest):", (e as Error)?.message);
      }
    }

    // Parse body: redirectUrl, promoCode, product, and (for guests) guestEmail
    let redirectUrl = safeRedirectUrl(null);
    // Mollie must always call our own webhook. Never let a checkout caller
    // choose an outbound destination.
    const webhookUrl = `${supabaseUrl}/functions/v1/mollie-webhook`;
    let rawPromoCode: string | null = null;
    let rawProduct: string | null = null;
    let guestEmail: string | null = null;
    let billingAddress: Record<string, string> | null = null;
    let forceMethod: string | null = null;

    try {
      const body = await req.json();
      redirectUrl = safeRedirectUrl(body?.redirectUrl);
      if (typeof body?.promoCode === "string") rawPromoCode = body.promoCode;
      if (typeof body?.product === "string") rawProduct = body.product;
      if (typeof body?.guestEmail === "string") guestEmail = body.guestEmail.trim().toLowerCase();
      if (body?.billingAddress && typeof body.billingAddress === "object") {
        billingAddress = body.billingAddress;
      }
      if (typeof body?.method === "string") forceMethod = body.method;

    } catch {
      // No body or invalid JSON — use defaults
    }

    // ---- Product selection (catalog imported from _shared/productCatalog) ----
    // NOTE: l'offre "initiation_7d" (4,99 €) a été fusionnée dans l'offre Premium.
    // Toute demande d'achat est désormais routée vers "premium" — le contenu
    // de l'initiation 7 jours est inclus dans l'activation Premium côté webhook.
    if (rawProduct === "initiation_7d") {
      return jsonResponse(
        {
          error: "product_discontinued",
          message:
            "L'offre Initiation 7 jours n'est plus vendue séparément. Elle est désormais incluse dans l'offre Premium.",
          replacement: "premium",
        },
        410,
      );
    }
    const productKey: ProductKey = "premium";
    const product = PRODUCT_CATALOG[productKey];

    // ---- Resolve effective email + identity ----
    // A guest must provide a valid email before Mollie creates a payment.
    // Otherwise a successful charge could have no account-activation path.
    const effectiveEmail = authedUser?.email ?? (isValidEmail(guestEmail) ? guestEmail : null);
    const isGuest = !authedUser;

    if ((isGuest && !isValidEmail(guestEmail)) || !isValidEmail(effectiveEmail)) {
      return jsonResponse({ error: "guest_email_required" }, 400);
    }

    if (isGuest && !product.allowGuestCheckout) {
      // Guest eligibility is now declared on the product itself in the
      // shared catalog — adding a non-guest product is a one-line opt-out.
      return jsonResponse({ error: "guest_not_allowed_for_product", product: productKey }, 400);
    }

    // An address that already has an account must sign in before paying.
    // Same match as the webhook uses (profiles.email, set by the server only).
    const refusal = await guestCheckoutRefusal(isGuest, effectiveEmail, (email) =>
      serviceClient.from("profiles").select("user_id").eq("email", email).limit(1));
    if (refusal) return jsonResponse({ error: refusal.error }, refusal.status);

    // ---- Promo code validation (server-authoritative) ----
    // Promos only apply to the premium product.
    const PROMO_CATALOG: Record<string, { discountCents: number; label: string }> = {
      ANCRAGE15: { discountCents: 1500, label: "Ancrage15 (-15€)" },
      ELO19: { discountCents: 9250, label: "ELO19 (4,50 €)" },
    };

    const normalizedPromo = (rawPromoCode ?? "").trim().toUpperCase();

    // If a promo was sent for a product that doesn't accept promos, fail loudly
    // so the front-end can show a precise error instead of silently ignoring it.
    if (normalizedPromo && !product.allowPromo) {
      return jsonResponse(
        { error: "promo_not_allowed_for_product", product: productKey },
        400,
      );
    }

    const promo = normalizedPromo && product.allowPromo ? PROMO_CATALOG[normalizedPromo] : null;

    // If client sent a code but it's invalid (and the product accepts promos)
    // → reject explicitly so the UI can tell the user.
    if (normalizedPromo && product.allowPromo && !promo) {
      return jsonResponse({ error: "invalid_promo_code", code: normalizedPromo }, 400);
    }

    const basePriceCents = product.priceCents;

    // ---- Familles Fondatrices : tarif du moment, décidé par la base ----
    // Le compteur ne bouge qu'avec des paiements réellement validés, donc le
    // palier lu ici est toujours celui qui reste à prendre. Aucun code promo,
    // aucune manipulation manuelle.
    let foundingTier: string | null = null;
    let foundingCents = basePriceCents;
    try {
      const { data: offer, error: offerErr } = await serviceClient.rpc("get_founding_offer");
      if (offerErr) throw offerErr;
      const cents = Number((offer as Record<string, unknown>)?.price_cents);
      const tier = (offer as Record<string, unknown>)?.tier_key;
      if (Number.isFinite(cents) && cents >= 100 && cents <= basePriceCents) {
        foundingCents = Math.floor(cents);
        foundingTier = typeof tier === "string" ? tier : null;
      }
    } catch (e) {
      // En cas de souci, on retombe sur le tarif plein : jamais moins cher par accident.
      console.warn("[create-mollie-payment] founding offer lookup failed:", (e as Error)?.message);
    }

    // Le tarif fondatrice et un code promo ne se cumulent pas : on garde
    // simplement la meilleure remise pour la famille.
    const foundingDiscountCents = Math.max(0, basePriceCents - foundingCents);
    const promoDiscountCents = promo?.discountCents ?? 0;
    const discountCents = Math.max(foundingDiscountCents, promoDiscountCents);
    const foundingApplied = foundingDiscountCents >= promoDiscountCents && foundingDiscountCents > 0;
    const finalCents = Math.max(0, basePriceCents - discountCents);
    // Mollie minimum is 1 cent for EUR — guard against a free total.
    if (finalCents < 100) {
      return jsonResponse({ error: "amount_below_minimum" }, 400);
    }
    const finalAmountEur = (finalCents / 100).toFixed(2);
    const vatAmountEur = (Math.round(finalCents / 6) / 100).toFixed(2);

    const FOUNDING_LABELS: Record<string, string> = {
      fondatrice: "Famille Fondatrice",
      pionniere: "Famille Pionnière",
      premiere: "Première Génération",
      suivante: "Famille suivante",
    };

    const description = foundingApplied && foundingTier && FOUNDING_LABELS[foundingTier]
      ? `${product.description} (${FOUNDING_LABELS[foundingTier]})`
      : promo
        ? `${product.description} (${promo.label})`
        : product.description;


    // Validate optional billing address (required by Klarna)
    let validatedBillingAddress: Record<string, string> | null = null;
    if (billingAddress) {
      const required = ["streetAndNumber", "postalCode", "city", "country"];
      const missing = required.filter((k) => !(billingAddress as any)[k]);
      if (missing.length) {
        return jsonResponse({ error: "billing_address_incomplete", missing }, 400);
      }
      const givenName = (billingAddress as any).givenName?.toString().trim();
      const familyName = (billingAddress as any).familyName?.toString().trim();
      validatedBillingAddress = {
        streetAndNumber: String((billingAddress as any).streetAndNumber).trim(),
        postalCode: String((billingAddress as any).postalCode).trim(),
        city: String((billingAddress as any).city).trim(),
        country: String((billingAddress as any).country).trim().toUpperCase(),
        ...(givenName ? { givenName } : {}),
        ...(familyName ? { familyName } : {}),
        ...(effectiveEmail ? { email: effectiveEmail } : {}),
      };
    }

    const methodField = forceMethod
      ? forceMethod
      : ["creditcard", "klarna", "paypal", "bancontact", "ideal"];

    // Create Mollie payment with user metadata
    const molliePayload: Record<string, unknown> = {
      amount: { currency: "EUR", value: finalAmountEur },
      description,
      redirectUrl,
      webhookUrl,
      locale: "fr_FR",
      method: methodField,
      lines: [
        {
          type: "digital",
          description,
          quantity: 1,
          quantityUnit: "pcs",
          unitPrice: { currency: "EUR", value: finalAmountEur },
          totalAmount: { currency: "EUR", value: finalAmountEur },
          vatRate: "20.00",
          vatAmount: { currency: "EUR", value: vatAmountEur },
          sku: productKey,
        },
      ],
      metadata: {
        user_id: authedUser?.id ?? null,
        email: effectiveEmail,
        is_guest: isGuest,
        type: product.metadataType,
        product: productKey,
        base_price_cents: basePriceCents,
        discount_cents: discountCents,
        final_cents: finalCents,
        promo_code: !foundingApplied && promo ? normalizedPromo : null,
        founding_tier: foundingApplied ? foundingTier : null,

        method_forced: forceMethod ?? null,
      },
    };
    if (validatedBillingAddress) {
      molliePayload.billingAddress = validatedBillingAddress;
    }

    console.log("Creating Mollie payment:", JSON.stringify({
      user_id: authedUser?.id ?? null,
      is_guest: isGuest,
      promo_code: promo ? normalizedPromo : null,
      final_cents: finalCents,
    }));

    const mollieRes = await fetch("https://api.mollie.com/v2/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mollieKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(molliePayload),
    });

    const mollieData = await mollieRes.json();

    if (!mollieRes.ok) {
      console.error("Mollie create payment error:", mollieRes.status, redactEmails(JSON.stringify(mollieData)));
      return jsonResponse({ error: "Failed to create payment", details: mollieData }, 502);
    }

    const checkoutUrl = mollieData._links?.checkout?.href;

    if (!checkoutUrl) {
      console.error("No checkout URL in Mollie response:", redactEmails(JSON.stringify(mollieData)));
      return jsonResponse({ error: "No checkout URL returned" }, 502);
    }

    // Freeze the server-issued quote before exposing the checkout URL. The
    // webhook verifies Mollie's charge against this row, never against a
    // future catalog price. No checkout is returned if persistence fails.
    const quote = buildPaymentQuote({
      product: productKey,
      base_price_cents: basePriceCents,
      discount_cents: discountCents,
      final_cents: finalCents,
      promo_code: !foundingApplied && promo ? normalizedPromo : null,
      founding_tier: foundingApplied ? foundingTier : null,
    });
    const { error: quoteError } = await serviceClient.from("premium_activation_log").insert({
      user_id: authedUser?.id ?? null,
      payment_id: mollieData.id,
      status: "created",
      amount: finalCents,
      source: "create-mollie-payment",
      message: "Server quote persisted before checkout",
      raw: { ...quote, email: effectiveEmail, is_guest: isGuest },
    });
    if (quoteError) {
      console.error("Payment quote persistence failed:", quoteError.message);
      return jsonResponse({ error: "payment_quote_persistence_failed" }, 502);
    }

    // Append the Mollie payment id to the redirectUrl so the front-end can
    // identify which payment came back (success vs cancel/failed/expired)
    // and fetch the right invoice. Mollie allows PATCHing redirectUrl while
    // the payment is still `open`.
    try {
      const sep = redirectUrl.includes("?") ? "&" : "?";
      const finalRedirect = `${redirectUrl}${sep}payment_id=${encodeURIComponent(mollieData.id)}`;
      const patchRes = await fetch(`https://api.mollie.com/v2/payments/${mollieData.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${mollieKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ redirectUrl: finalRedirect }),
      });
      if (!patchRes.ok) {
        const errBody = await patchRes.text();
        console.warn("Mollie PATCH redirectUrl failed:", patchRes.status, redactEmails(errBody));
      }
    } catch (e) {
      console.warn("Mollie PATCH redirectUrl error:", (e as Error)?.message);
    }

    console.log("Payment created:", JSON.stringify({
      payment_id: mollieData.id,
      status: mollieData.status,
      checkoutUrl,
    }));

    return jsonResponse({
      checkoutUrl,
      paymentId: mollieData.id,
      status: mollieData.status,
    });
  } catch (err) {
    console.error("Create payment error:", err instanceof Error ? err.message : String(err));
    return jsonResponse({ error: "Internal error" }, 500);
  }
});