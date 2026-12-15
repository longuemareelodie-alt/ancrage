import { describe, expect, it, vi } from "vitest";
import { runPaymentStep, assertPaymentClosure } from "../../supabase/functions/_shared/paymentOperations";
import { readFileSync } from "node:fs";

describe("Nanãh payment recovery — simulated checkpoints", () => {
  it("continues emails after premium activation without activating twice", async () => {
    const steps = { account: true, premium: true };
    const activate = vi.fn(); const email = vi.fn(); const save = vi.fn();
    await runPaymentStep(steps, "premium", activate, save);
    await runPaymentStep(steps, "welcome_email", email, save);
    expect(activate).not.toHaveBeenCalled(); expect(email).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith("welcome_email");
  });
  it("does not mark a failed email complete and retries it", async () => {
    const steps = {}; const email = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    const save = vi.fn();
    await expect(runPaymentStep(steps, "welcome_email", email, save)).rejects.toThrow("offline");
    expect(save).not.toHaveBeenCalled();
    await runPaymentStep(steps, "welcome_email", email, save);
    expect(email).toHaveBeenCalledTimes(2); expect(steps).toEqual({ welcome_email: true });
  });
  it("never skips a step whose checkpoint failed", async () => {
    const steps = {}; const action = vi.fn(); const save = vi.fn().mockRejectedValue(new Error("lost owner"));
    await expect(runPaymentStep(steps, "admin_email", action, save)).rejects.toThrow("lost owner");
    expect(steps).toEqual({});
  });
  it("does not resend an already confirmed operation", async () => {
    const action = vi.fn(); const save = vi.fn();
    await runPaymentStep({ welcome_email: true }, "welcome_email", action, save);
    expect(action).not.toHaveBeenCalled(); expect(save).not.toHaveBeenCalled();
  });
  it.each([null, { status: "completed", updated: 0 }, { status: "lost_owner", updated: 1 }])(
    "rejects an unconfirmed closure %s", result => expect(() => assertPaymentClosure(result)).toThrow("payment_claim_not_closed"),
  );
  it("accepts only one successfully closed row", () => expect(() => assertPaymentClosure({ status: "completed", updated: 1 })).not.toThrow());
  it("payment webhook cannot create a commission", () => {
    const source = readFileSync("supabase/functions/mollie-webhook/index.ts", "utf8");
    expect(source).not.toContain('from("ambassador_referrals")');
    expect(source).not.toContain('rpc("ensure_ambassador_profile"');
  });
  it("asks Mollie to retry while another execution holds the payment", () => {
    const source = readFileSync("supabase/functions/mollie-webhook/index.ts", "utf8");
    const guard = source.indexOf('claimResult?.status === "in_progress"');
    expect(guard).toBeGreaterThan(0);
    expect(source.slice(guard, guard + 120)).toContain("retryAck(");
  });
  it("lets an expired execution be resumed and fences the old one", () => {
    const sql = readFileSync(".lovable/prepared/nana-achat/payment_resume.sql", "utf8");
    expect(sql).toContain("lease_expires_at");
    expect(sql).toContain("IF v_lease > now() THEN");
    expect(sql).toContain("'execution_owner', v_owner");
    expect(sql).toContain("IS DISTINCT FROM _owner::text");
  });
  it("retries the founding slot instead of dropping it", () => {
    const source = readFileSync("supabase/functions/mollie-webhook/index.ts", "utf8");
    expect(source).toContain("if (foundingErr) throw foundingErr;");
    expect(source.indexOf('rpc("claim_founding_slot"')).toBeLessThan(source.indexOf('_operation: "complete"'));
  });
});
