// Acheter sans être connecté·e est réservé aux adresses sans compte : sinon
// n'importe qui pourrait changer l'accès du compte d'une autre personne.
export type AccountLookup = (email: string) => PromiseLike<{ data: unknown[] | null; error: unknown }>;

export const guestCheckoutRefusal = async (
  isGuest: boolean,
  email: string,
  lookup: AccountLookup,
): Promise<{ status: 409 | 503; error: "account_exists" | "account_check_unavailable" } | null> => {
  if (!isGuest) return null;
  const { data, error } = await lookup(email);
  // Vérification impossible : on n'ouvre aucun paiement.
  if (error || !data) return { status: 503, error: "account_check_unavailable" };
  return data.length > 0 ? { status: 409, error: "account_exists" } : null;
};
