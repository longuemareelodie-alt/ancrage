// Adresses vers lesquelles un paiement ou un e-mail peut ramener quelqu'un.
// Tout le reste est remplacé par l'adresse officielle : le navigateur ne choisit
// jamais un site extérieur.
const PROJECT_ID = "91583804-2956-4a40-a5e0-d906c7eb1aa5";

const ALLOWED_HOSTS = new Set([
  "avecnanah.app",
  "www.avecnanah.app",
  "digitalmamanlibre.com",
  "www.digitalmamanlibre.com",
  "eclosiia.lovable.app",
  `${PROJECT_ID}.lovableproject.com`,
]);
const PREVIEW_HOST = new RegExp(`^[a-z0-9-]+--${PROJECT_ID}\\.lovable\\.app$`);

export const DEFAULT_SITE = "https://avecnanah.app";

const parseAllowed = (value: unknown): URL | null => {
  if (typeof value !== "string" || value.length > 1024) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (!ALLOWED_HOSTS.has(url.hostname) && !PREVIEW_HOST.test(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
};

export const safeRedirectUrl = (value: unknown): string =>
  parseAllowed(value)?.toString() ?? `${DEFAULT_SITE}/payment-pending`;

export const safeSiteOrigin = (value: unknown): string =>
  parseAllowed(value)?.origin ?? DEFAULT_SITE;
