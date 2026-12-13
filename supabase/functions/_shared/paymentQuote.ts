export const PAYMENT_QUOTE_VERSION = "1";

export interface PaymentQuote {
  quote_version: typeof PAYMENT_QUOTE_VERSION;
  product: "premium";
  base_price_cents: number;
  discount_cents: number;
  final_cents: number;
  currency: "EUR";
  promo_code: string | null;
  founding_tier: string | null;
}

export const buildPaymentQuote = (input: Omit<PaymentQuote, "quote_version" | "currency">): PaymentQuote => ({
  quote_version: PAYMENT_QUOTE_VERSION,
  currency: "EUR",
  ...input,
});

export const validatePaymentQuote = (
  quote: Pick<PaymentQuote, "final_cents" | "currency">,
  paidCents: number | null,
  currency: string | null,
): { ok: true } | { ok: false; reason: string } => {
  if (paidCents === null || paidCents !== quote.final_cents) {
    return { ok: false, reason: `amount_mismatch:${paidCents}!=${quote.final_cents}` };
  }
  if (currency !== quote.currency) {
    return { ok: false, reason: `currency_mismatch:${currency}` };
  }
  return { ok: true };
};
