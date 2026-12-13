import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidCheckoutEmail, normalizeCheckoutEmail } from "@/lib/checkoutEmail";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (email: string) => Promise<boolean>;
  loading?: boolean;
}

const GuestCheckoutEmailDialog = ({ open, onOpenChange, onSubmit, loading = false }: Props) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValidCheckoutEmail(email)) {
      setError("Saisis une adresse email valide, par exemple toi@exemple.fr.");
      return;
    }
    setError(null);
    const started = await onSubmit(normalizeCheckoutEmail(email));
    if (started) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ton email pour activer Nanãh</DialogTitle>
          <DialogDescription>
            Il sert à créer ton compte et à t’envoyer ton lien d’accès après le paiement.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="guest-checkout-email">Adresse email</Label>
            <Input
              id="guest-checkout-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="toi@exemple.fr"
              aria-describedby={error ? "guest-checkout-email-error" : undefined}
              aria-invalid={Boolean(error)}
              autoFocus
            />
            {error && <p id="guest-checkout-email-error" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Continuer vers le paiement
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default GuestCheckoutEmailDialog;
