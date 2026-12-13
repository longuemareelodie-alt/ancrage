import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { isServiceRoleCredential } from "../../supabase/functions/send-health-reminders/auth";

const CREATE_PAYMENT = readFileSync(
  "supabase/functions/create-mollie-payment/index.ts",
  "utf8",
);
const HEALTH_REMINDERS = readFileSync(
  "supabase/functions/send-health-reminders/index.ts",
  "utf8",
);

describe("Mollie payment callback destination", () => {
  it("always uses the server-owned webhook and ignores caller destinations", () => {
    expect(CREATE_PAYMENT).toContain(
      'const webhookUrl = `${supabaseUrl}/functions/v1/mollie-webhook`;',
    );
    expect(CREATE_PAYMENT).not.toMatch(/body\??\.webhookUrl/);
  });
});

describe("health reminder caller authentication", () => {
  it("rejects an unsigned token claiming the service role", () => {
    const forgedPayload = btoa(JSON.stringify({ role: "service_role" }))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "");
    const forgedToken = `header.${forgedPayload}.signature`;

    expect(isServiceRoleCredential(forgedToken, "the-real-server-secret")).toBe(false);
    expect(HEALTH_REMINDERS).not.toContain("JSON.parse(atob(padded)).role");
  });

  it("accepts only the exact server-held credential", () => {
    expect(isServiceRoleCredential("the-real-server-secret", "the-real-server-secret")).toBe(true);
    expect(isServiceRoleCredential("", "the-real-server-secret")).toBe(false);
    expect(isServiceRoleCredential("wrong-secret", "the-real-server-secret")).toBe(false);
  });
});
