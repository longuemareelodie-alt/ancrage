export const PAYMENT_STEPS = ["account", "premium", "activation_email", "welcome_email", "admin_email"] as const;
export type PaymentStep = typeof PAYMENT_STEPS[number];

/** Durable checkpoints are only marked after the operation confirms success. */
export async function runPaymentStep(
  steps: Record<string, boolean>,
  step: PaymentStep,
  action: () => Promise<void>,
  checkpoint: (step: PaymentStep) => Promise<void>,
): Promise<void> {
  if (steps[step] === true) return;
  await action();
  await checkpoint(step);
  steps[step] = true;
}

export function assertPaymentClosure(result: { status?: string; updated?: number } | null): void {
  if (result?.status !== "completed" || result.updated !== 1) {
    throw new Error("payment_claim_not_closed");
  }
}
