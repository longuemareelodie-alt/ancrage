// Les journaux serveur ne doivent contenir ni adresse email ni adresse de
// notification : ils sortent de la session de la personne concernée.
const EMAIL = /[^\s@"'<>,;:()[\]{}\\/=&?]+(?:@|%40)[^\s@"'<>,;:()[\]{}\\/=&?]+\.[a-z]{2,}/gi;
const URL_WITH_PATH = /https?:\/\/[^\s"'<>)]+/gi;

export const redactEmails = (text: string): string => text.replace(EMAIL, "[email masqué]");

/** Pour un message d'erreur qui peut recopier l'adresse appelée. */
export const redactEmailsAndUrls = (text: string): string =>
  redactEmails(text.replace(URL_WITH_PATH, "[adresse masquée]"));
