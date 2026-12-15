// Adresses autorisées pour l'envoi de notifications : uniquement les services
// de notification des navigateurs. Une adresse enregistrée par un compte ne
// doit jamais faire appeler un autre serveur par la fonction d'envoi.
// Garder en phase avec la contrainte `push_subscriptions_endpoint_allowed`.
const EXACT_HOSTS = new Set(["fcm.googleapis.com", "android.googleapis.com"]);
const HOST_SUFFIXES = ["push.services.mozilla.com", "push.apple.com"];
const STRICT_SUFFIXES = ["notify.windows.com"];

export function isAllowedPushEndpoint(endpoint: unknown): boolean {
  if (typeof endpoint !== "string" || endpoint.length > 2048) return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port !== "" || url.username !== "" || url.password !== "") return false;
  const host = url.hostname.toLowerCase();
  if (EXACT_HOSTS.has(host)) return true;
  if (HOST_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`))) return true;
  return STRICT_SUFFIXES.some((s) => host.endsWith(`.${s}`));
}
