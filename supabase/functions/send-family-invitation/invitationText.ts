// Ce qui part dans l'e-mail d'invitation : le prénom et le rôle viennent du
// serveur, et le petit mot personnel ne peut contenir ni lien ni adresse.
const ROLE_LABELS: Record<string, string> = {
  maman: "Maman",
  papa: "Papa",
  grand_parent: "Grand-parent",
  autre_parent: "Beau-parent",
  professionnel: "Professionnel",
  proche: "Proche",
  autre: "Autre",
};

export const invitationRoleLabel = (role: unknown): string =>
  (typeof role === "string" && ROLE_LABELS[role]) || "Proche";

export const invitationFirstName = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const name = value.replace(/[^\p{L}\p{M} '’-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 30);
  return name || null;
};

// Adresse web avec ou sans « https:// », e-mail, ou nom de domaine écrit seul.
const LINK = /(?:[a-z][a-z0-9+.-]*:\/\/|www\.)\S+|\S+@\S+|(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?:\/\S*)?/giu;

export const invitationNote = (value: unknown): string => {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u2028-\u202E\u2060-\u2064\uFEFF]/g, "")
    .replace(LINK, "[lien retiré]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
};
