import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { isValidCheckoutEmail, normalizeCheckoutEmail } from "@/lib/checkoutEmail";
import { buildPaymentQuote, validatePaymentQuote } from "../../supabase/functions/_shared/paymentQuote";

const CREATE = readFileSync("supabase/functions/create-mollie-payment/index.ts", "utf8");
const WEBHOOK = readFileSync("supabase/functions/mollie-webhook/index.ts", "utf8");
const SQL = readFileSync(".lovable/prepared/nana-achat/payment_quotes.sql", "utf8");

describe("Nana — activation email for guest checkout", () => {
  it("accepts and normalizes a usable email", () => {
    expect(isValidCheckoutEmail("  Maman@Example.fr ")).toBe(true);
    expect(normalizeCheckoutEmail(" Maman@Example.fr ")).toBe("maman@example.fr");
  });

  it.each([null, "", "maman", "maman@", "maman@example", "a b@example.fr"]) (
    "rejects %s before any Mollie checkout", (value) => {
      expect(isValidCheckoutEmail(value)).toBe(false);
    },
  );

  it("also enforces the email requirement in the server function", () => {
    expect(CREATE).toContain('error: "guest_email_required"');
    expect(CREATE.indexOf('error: "guest_email_required"')).toBeLessThan(CREATE.indexOf('fetch("https://api.mollie.com/v2/payments"'));
  });
});

describe("Nana — persistent server quote", () => {
  it("accepts the charged amount frozen at creation, independently of a later catalog", () => {
    const quote = buildPaymentQuote({
      product: "premium",
      base_price_cents: 9700,
      discount_cents: 6800,
      final_cents: 2900,
      promo_code: null,
      founding_tier: "fondatrice",
    });
    expect(validatePaymentQuote(quote, 2900, "EUR")).toEqual({ ok: true });
  });

  it("rejects a different charge or currency", () => {
    const quote = buildPaymentQuote({
      product: "premium",
      base_price_cents: 9700,
      discount_cents: 0,
      final_cents: 9700,
      promo_code: null,
      founding_tier: null,
    });
    expect(validatePaymentQuote(quote, 2900, "EUR").ok).toBe(false);
    expect(validatePaymentQuote(quote, 9700, "USD").ok).toBe(false);
  });

  it("persists the quote before returning the Mollie checkout", () => {
    const persist = CREATE.indexOf('source: "create-mollie-payment"');
    const checkout = CREATE.indexOf("return jsonResponse({\n      checkoutUrl");
    expect(persist).toBeGreaterThan(0);
    expect(persist).toBeLessThan(checkout);
    expect(CREATE).toContain("payment_quote_persistence_failed");
  });
});

describe("Nana — simultaneous paid confirmations", () => {
  it("uses one row lock and one quote row per Mollie payment", () => {
    expect(SQL).toContain("FOR UPDATE");
    expect(SQL).toContain("premium_activation_log_quote_payment_id_key");
    expect(SQL).toContain("status = 'processing'");
    expect(SQL).not.toContain("interval '15 minutes'");
    expect(SQL).toContain("execution_owner");
  });

  it("claims before account creation, activation and emails", () => {
    const claim = WEBHOOK.indexOf('rpc("claim_premium_payment"');
    expect(claim).toBeGreaterThan(0);
    expect(claim).toBeLessThan(WEBHOOK.indexOf("const { data: created, error: createErr }"));
    expect(claim).toBeLessThan(WEBHOOK.indexOf('runPaymentStep(premiumSteps, "premium"'));
    expect(claim).toBeLessThan(WEBHOOK.indexOf('templateName: "welcome-premium"'));
  });

  it("keeps deterministic email keys and completes only after side effects", () => {
    expect(WEBHOOK).toContain("idempotencyKey: `welcome-premium-${paymentId}`");
    expect(WEBHOOK).toContain("idempotencyKey: `admin-notify-${paymentId}`");
    expect(WEBHOOK.indexOf('templateName: "welcome-premium"')).toBeLessThan(
      WEBHOOK.indexOf("assertPaymentClosure(closure)"),
    );
  });

  it("leaves failed, canceled and authorized payments outside the paid claim", () => {
    const nonPaidExit = WEBHOOK.indexOf('if (payment.status !== "paid")');
    const claim = WEBHOOK.indexOf('rpc("claim_premium_payment"');
    expect(nonPaidExit).toBeGreaterThan(0);
    expect(nonPaidExit).toBeLessThan(claim);
  });
});
