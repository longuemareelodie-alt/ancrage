import { Link } from "react-router-dom";

/** Shown when a signed-out buyer types an address that already has an account. */
const AccountExistsNotice = () => (
  <div role="alert" className="space-y-2 rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm">
    <p>
      Un compte existe déjà avec cette adresse. Connecte-toi avant de payer (ou utilise « Mot de passe
      oublié »). Aucun paiement n’a été lancé.
    </p>
    <Link to="/auth?redirect=/paywall" className="inline-block font-semibold underline">
      Me connecter
    </Link>
  </div>
);

export default AccountExistsNotice;
