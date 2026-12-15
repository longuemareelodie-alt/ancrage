import { useEffect, useState } from "react";

import Footer from "@/components/Footer";
import { useMolliePayment } from "@/hooks/useMolliePayment";
import { useAuth } from "@/contexts/AuthContext";
import GuestCheckoutEmailDialog from "@/components/GuestCheckoutEmailDialog";
import { track } from "@/lib/landingAnalytics";
import Nav from "@/components/landing/v5/Nav";
import MobileStickyCTA from "@/components/landing/v3/MobileStickyCTA";
import { Etapes, Features, Final, Hero, Histoire, Mecanisme, PourToi, Prix, Questions, RappelOffre, Reconnais } from "@/components/landing/v5/Sections";

/**
 * Page de vente Nanãh — même douceur que l’appli (ivoire, rose, lavande, sauge, lapin).
 * Hero → Tu te reconnais ? → 4 états → 4 blocs → pour toi → histoire → étapes → tarif → questions → appel final.
 * Aucun chiffre, témoignage ou compte à rebours inventé : le tarif vient de la base.
 */

const Index = () => {
  const { user } = useAuth();
  const { startPayment, loading } = useMolliePayment();
  const [guestOpen, setGuestOpen] = useState(false);
  const [pendingPromo, setPendingPromo] = useState<string | null>(null);

  const onCTA = (promoCode?: unknown) => {
    const promo = typeof promoCode === "string" ? promoCode : null;
    if (user) {
      void startPayment({ promoCode: promo });
      return;
    }
    setPendingPromo(promo);
    setGuestOpen(true);
  };

  const startGuestPayment = (guestEmail: string) =>
    startPayment({ promoCode: pendingPromo, guestEmail });

  useEffect(() => {
    track("landing_view");
  }, []);

  return (
    <div className="nanah-landing bg-landing min-h-screen overflow-x-clip text-night-foreground">
      <Nav onCTA={onCTA} loading={loading} />
      <main className="pb-14 md:pb-0">
        <Hero onCTA={onCTA} loading={loading} />
        <Reconnais />
        <Mecanisme onCTA={onCTA} loading={loading} />
        <Features />
        <PourToi />
        <RappelOffre onCTA={onCTA} loading={loading} />
        <Histoire />
        <Etapes />
        <Prix onCTA={onCTA} loading={loading} />
        <Questions />
        <Final onCTA={onCTA} loading={loading} />
      </main>
      <div className="bg-background text-foreground">
        <Footer />
      </div>
      <MobileStickyCTA onCTA={onCTA} loading={loading} />
      <GuestCheckoutEmailDialog
        open={guestOpen}
        onOpenChange={setGuestOpen}
        onSubmit={startGuestPayment}
        loading={loading}
      />
    </div>
  );
};

export default Index;
