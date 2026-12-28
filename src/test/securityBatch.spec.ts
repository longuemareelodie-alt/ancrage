import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { safeRedirectUrl, safeSiteOrigin } from "../../supabase/functions/_shared/redirectUrl";
import { redactEmails, redactEmailsAndUrls } from "../../supabase/functions/_shared/redact";
import { safeViewType } from "@/lib/privateFiles";
import fr from "@/i18n/locales/fr.json";

describe("retour après paiement", () => {
  it.each([
    "https://avecnanah.app/payment-pending",
    "https://www.digitalmamanlibre.com/payment-pending",
    "https://eclosiia.lovable.app/payment-pending",
    "https://id-preview--91583804-2956-4a40-a5e0-d906c7eb1aa5.lovable.app/payment-pending",
  ])("garde une adresse de l'appli : %s", (url) => {
    expect(safeRedirectUrl(url)).toBe(url);
  });

  it.each([
    "https://piege.example/payment-pending",
    "https://autre-projet.lovable.app/payment-pending",
    "https://avecnanah.app.piege.example/",
    "https://avecnanah.app@piege.example/",
    "http://avecnanah.app/",
    "javascript:alert(1)",
    null,
  ])("remplace toute autre adresse : %s", (url) => {
    expect(safeRedirectUrl(url)).toBe("https://avecnanah.app/payment-pending");
    expect(safeSiteOrigin(url)).toBe("https://avecnanah.app");
  });
});

describe("journaux serveur", () => {
  it("masque les adresses email et les adresses de notification", () => {
    expect(redactEmails(JSON.stringify({ email: "marie.dupont+x@exemple.fr" }))).not.toContain("marie");
    expect(redactEmailsAndUrls("échec https://fcm.googleapis.com/fcm/send/abc123")).not.toContain("abc123");
  });
});

describe("fichiers privés ouverts dans l'appli", () => {
  it("n'affiche que les images et les PDF", () => {
    expect(safeViewType("application/pdf")).toBe("application/pdf");
    expect(safeViewType("image/jpeg")).toBe("image/jpeg");
    expect(safeViewType("text/html")).toBe("application/octet-stream");
    expect(safeViewType("image/svg+xml")).toBe("application/octet-stream");
  });
});

describe("contenu réservé absent de l'appli livrée", () => {
  it("ne contient ni les étapes réservées ni les fiches de signes", () => {
    const entries = Object.values(fr.emotion_detail.data) as Record<string, unknown>[];
    expect(entries.some((e) => "locked" in e)).toBe(false);
    expect(readFileSync("src/data/emotionStyleVariants.ts", "utf8")).not.toMatch(/locked:/);
    expect(readFileSync("src/data/lsfCatalog.ts", "utf8")).not.toMatch(/gesture:\s*"/);
    expect(readFileSync("src/data/lsfNewSigns.ts", "utf8")).not.toMatch(/gesture:\s*"/);
  });

  it("ne contient pas les premières étapes des exercices émotionnels", () => {
    const entries = Object.values(fr.emotion_detail.data) as Record<string, unknown>[];
    expect(entries.some((e) => "free" in e)).toBe(false);
    const variants = readFileSync("src/data/emotionStyleVariants.ts", "utf8");
    expect(variants).not.toContain("Inspire 4 secondes par le nez");
    expect(variants).not.toContain("Regarde autour de toi");
    expect(readFileSync("src/data/emotions.ts", "utf8")).not.toMatch(/details:/);
  });

  it("ne contient pas le programme de 8 semaines", () => {
    const bundled = readFileSync("src/data/parcoursJours.ts", "utf8") + readFileSync("src/data/parcoursSemaines.ts", "utf8");
    expect(bundled).not.toContain("La lettre à moi-même");
    expect(bundled).not.toContain("Faire connaissance avec moi");
    expect(bundled).not.toContain("distinguer les faits des interprétations");
  });

  it("ne contient pas les exercices calmants", () => {
    const page = readFileSync("src/pages/CalmeEnClair.tsx", "utf8");
    expect(page).not.toMatch(/steps:\s*\[/);
    expect(page).not.toContain("Pose une main sur ton cœur");
  });
});
