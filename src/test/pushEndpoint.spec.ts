import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { isAllowedPushEndpoint } from "../../supabase/functions/_shared/pushEndpoint";

describe("push notification destinations", () => {
  it("accepts the browsers' push services", () => {
    for (const ok of [
      "https://web.push.apple.com/QABC123",
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://db5p.notify.windows.com/w/?token=abc",
    ]) expect(isAllowedPushEndpoint(ok)).toBe(true);
  });

  it("refuses any other address", () => {
    for (const bad of [
      "https://evil.example/hook",
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://fcm.googleapis.com.evil.example/x",
      "https://fcm.googleapis.com@evil.example/x",
      "https://fcm.googleapis.com:8443/x",
      "https://evilpush.apple.com/x",
      "https://notify.windows.com/x",
      "https://169.254.169.254/latest/meta-data",
      "http://localhost:5432/",
      "not a url",
      "",
      null,
    ]) expect(isAllowedPushEndpoint(bad)).toBe(false);
  });

  it("is enforced before the notification is sent", () => {
    const src = readFileSync("supabase/functions/send-push-notifications/index.ts", "utf8");
    const guard = src.indexOf("isAllowedPushEndpoint(subscription.endpoint)");
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(src.indexOf("fetch(subscription.endpoint"));
  });

  it("keeps the paid activity guides out of the app bundle", () => {
    expect(readFileSync("src/data/activitiesCatalog.ts", "utf8")).not.toMatch(/steps:\s*\[/);
  });
});
