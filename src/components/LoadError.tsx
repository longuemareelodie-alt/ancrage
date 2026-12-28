import { WifiOff } from "lucide-react";

/** Lecture impossible : on le dit, sans afficher un écran vide qui pourrait être enregistré. */
const LoadError = ({ what, onRetry, className = "" }: { what: string; onRetry: () => void; className?: string }) => (
  <div role="alert" className={`mx-auto max-w-md px-5 py-10 text-center ${className}`}>
    <WifiOff className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
    <p className="mt-3 text-sm font-semibold text-foreground">Je n'ai pas pu charger {what}.</p>
    <p className="mt-1 text-sm text-muted-foreground">Ce qui est enregistré n'a pas changé. Vérifie ta connexion.</p>
    <button type="button" onClick={onRetry} className="mt-4 min-h-[44px] rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">
      Réessayer
    </button>
  </div>
);

export default LoadError;
