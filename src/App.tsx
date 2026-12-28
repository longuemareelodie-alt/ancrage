import { forwardRef, ReactNode } from "react";
import SituationPage from "./pages/autonomie/Situation";
import ChoixVisuelPage from "./pages/autonomie/ChoixVisuel";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { AnimatePresence } from "framer-motion";
import ProtectedRoute from "@/components/ProtectedRoute";
import PaidRoute from "@/components/PaidRoute";
import AdminRoute from "@/components/AdminRoute";
import PageTransition from "@/components/PageTransition";
import BottomNav from "@/components/BottomNav";
import DayNightToggle from "@/components/DayNightToggle";
import NextActionBadge from "@/components/pulse/NextActionBadge";
import TopNav from "@/components/TopNav";
import ScrollToHash from "@/components/ScrollToHash";
import { RouteTransitionProvider } from "@/components/RouteTransition";
import SplashScreen from "@/components/SplashScreen";
import GentleCelebration from "@/components/GentleCelebration";
import MesBadges from "@/pages/moi/MesBadges";


import GuidedTour from "@/components/GuidedTour";
import RestartTourButton from "@/components/RestartTourButton";
import DiscoveryBadge from "@/components/DiscoveryBadge";
import { DiscoveryProvider } from "@/contexts/DiscoveryContext";
import PreferencesSync from "@/components/PreferencesSync";
import Index from "./pages/Index";
import RechercheGlobale from "./pages/RechercheGlobale";
import Invitation from "./pages/Invitation";
import { useAcceptPendingInvitation } from "@/hooks/useAcceptPendingInvitation";
import QuizResultat from "./pages/QuizResultat";
import Dashboard from "./pages/Dashboard";
import Emotions from "./pages/Emotions";
import EmotionDetail from "./pages/EmotionDetail";
import Comprendre from "./pages/Comprendre";
import Avancer from "./pages/Avancer";
import { ParcoursBilanPage, ParcoursJourPage } from "./pages/ParcoursFiche";
import AllerPlusLoin from "./pages/AllerPlusLoin";
import Parcours from "./pages/Parcours";

import Auth from "./pages/Auth";
import Profil from "./pages/Profil";
import ProfilStyle from "./pages/ProfilStyle";
import Parametres from "./pages/Parametres";
import ResetPassword from "./pages/ResetPassword";
import SetPassword from "./pages/SetPassword";
import ActivationCompte from "./pages/ActivationCompte";
import NotFound from "./pages/NotFound";
import CGV from "./pages/CGV";
import Confidentialite from "./pages/Confidentialite";
import MentionsLegales from "./pages/MentionsLegales";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentPending from "./pages/PaymentPending";
import PaymentCanceled from "./pages/PaymentCanceled";
import Checkin from "./pages/Checkin";
import Historique from "./pages/Historique";
import PostFlow from "./pages/PostFlow";
import Paywall from "./pages/Paywall";
import Comparison from "./pages/Comparison";
import AppliOrganisationFamiliale from "./pages/AppliOrganisationFamiliale";
import Unsubscribe from "./pages/Unsubscribe";
import Emergency from "./pages/Emergency";
import Sante from "./pages/Sante";
import SanteRendezVous from "./pages/SanteRendezVous";
import SanteMedicaments from "./pages/SanteMedicaments";
import SanteFicheMedicale from "./pages/SanteFicheMedicale";
import SanteProfilsFamiliaux from "./pages/SanteProfilsFamiliaux";
import SanteRessources from "./pages/SanteRessources";
import Demarches from "./pages/Demarches";
import SanteBienEtre from "./pages/SanteBienEtre";
import FicheUrgencePublique from "./pages/FicheUrgencePublique";
import DocumentPartage from "./pages/DocumentPartage";
import CalmeEnClair from "./pages/CalmeEnClair";
import PackSanteFamilial from "./pages/PackSanteFamilial";
import CarnetMedical from "./pages/CarnetMedical";
import DocumentsProfil from "./pages/DocumentsProfil";
import OrdonnancesProfil from "./pages/OrdonnancesProfil";

import ChargeMentale from "./pages/ChargeMentale";
import Danger from "./pages/Danger";
import PremiumActivationLogPage from "./pages/admin/PremiumActivationLog";
import PremiumAuditListPage from "./pages/admin/PremiumAuditList";
import WebhookAnomaliesPage from "./pages/admin/WebhookAnomalies";
import PendingEmailsAdminPage from "./pages/admin/PendingEmails";
import AmbassadorPayoutsPage from "./pages/admin/AmbassadorPayouts";
import FounderOrdersPage from "./pages/admin/FounderOrders";
import LiesAutrementHome from "./pages/lies/LiesAutrementHome";
import LsfHome from "./pages/lies/LsfHome";
import LsfTheme from "./pages/lies/LsfTheme";
import SignesNouveaux from "./pages/lies/SignesNouveaux";
import LsfFlashcards from "./pages/lies/LsfFlashcards";
import RessourcesPage from "./pages/lies/RessourcesPage";
import CrisePage from "./pages/lies/CrisePage";
import JournalPage from "./pages/lies/JournalPage";
import CommunautePage from "./pages/lies/CommunautePage";
import ActivitesPage from "./pages/lies/ActivitesPage";
import FeelingsHome from "./pages/feelings/FeelingsHome";
import FeelingsHistory from "./pages/feelings/FeelingsHistory";
import CommunauteModeration from "./pages/admin/CommunauteModeration";
import Moi from "./pages/hubs/Moi";
import MoiApaisement from "./pages/hubs/MoiApaisement";
import MoiChemin from "./pages/hubs/MoiChemin";
import Autonomie from "./pages/hubs/Autonomie";
import AutonomieStudio from "./pages/hubs/AutonomieStudio";
import Ressources from "./pages/hubs/Ressources";
import PlusHub from "./pages/hubs/Plus";
import PortraitTransformation from "./pages/PortraitTransformation";
import LivreReconstruction from "./pages/LivreReconstruction";
import FriseEvolution from "./pages/FriseEvolution";
import MonImpact from "./pages/MonImpact";
import AmbassadriceContrat from "./pages/AmbassadriceContrat";
import DevenirAmbassadrice from "./pages/DevenirAmbassadrice";

import OAuthConsent from "./pages/OAuthConsent";
import { useEffect } from "react";
import Budget from "./pages/Budget";
import Coffre from "./pages/Coffre";
import Organisation from "./pages/Organisation";
import Statistiques from "./pages/Statistiques";
import Famille from "./pages/Famille";
import Aujourdhui from "./pages/Aujourdhui";
import BilanJournee from "./pages/BilanJournee";
import ViderMaTete from "./pages/pulse/ViderMaTete";
import MonRythme from "./pages/pulse/MonRythme";
import Onboarding from "./pages/Onboarding";
import MonEclosia from "./pages/MonEclosia";
import MesEspaces from "./pages/MesEspaces";
import MoiEmotions from "./pages/moi/MoiEmotions";
import MoiObjectifs from "./pages/moi/MoiObjectifs";
import MoiHabitudes from "./pages/moi/MoiHabitudes";
import Business from "./pages/business/Business";
import FicheMembre from "./pages/famille/FicheMembre";
import StudioHome from "./pages/autonomie/StudioHome";
import SupportEditor from "./pages/autonomie/SupportEditor";
import Bibliotheque from "./pages/autonomie/Bibliotheque";
import MesSupports from "./pages/autonomie/MesSupports";

import Assistant from "./pages/autonomie/Assistant";
import GenerateurPdf from "./pages/autonomie/GenerateurPdf";


const queryClient = new QueryClient();

/**
 * AnimatePresence (framer-motion) attaches a ref to its direct child to
 * coordinate exit animations. `<Routes>` from react-router is a function
 * component and cannot receive refs, which triggers the warning:
 *   "Function components cannot be given refs."
 *
 * We wrap it in a `forwardRef` div so the ref lands on a real DOM node.
 */
const RoutesWrapper = forwardRef<HTMLDivElement, { children: ReactNode }>(
  ({ children }, ref) => (
    <div ref={ref} className="contents">
      {children}
    </div>
  ),
);
RoutesWrapper.displayName = "RoutesWrapper";

const AnimatedRoutes = () => {
  const location = useLocation();
  useAcceptPendingInvitation();

  return (
    <RouteTransitionProvider>
      <ScrollToHash />
      <TopNav />
      <DiscoveryBadge />

      <GuidedTour />
      <AnimatePresence mode="wait">
        <RoutesWrapper key={location.pathname}>
          <Routes location={location}>
        <Route path="/" element={<PageTransition><Index /></PageTransition>} />
        <Route path="/devenir-ambassadrice" element={<Navigate to="/" replace />} />

        <Route path="/quiz-resultat" element={<PageTransition><QuizResultat /></PageTransition>} />
        <Route path="/dashboard" element={<Navigate to="/aujourdhui" replace />} />
        <Route path="/calme" element={<PaidRoute><PageTransition><CalmeEnClair /></PageTransition></PaidRoute>} />
        <Route path="/emotions" element={<PaidRoute><PageTransition><Emotions /></PageTransition></PaidRoute>} />
        <Route path="/emotion/:emotion" element={<PaidRoute><PageTransition><EmotionDetail /></PageTransition></PaidRoute>} />


        <Route path="/comprendre" element={<PaidRoute><PageTransition><Comprendre /></PageTransition></PaidRoute>} />
        <Route path="/avancer" element={<PaidRoute><PageTransition><Avancer /></PageTransition></PaidRoute>} />
        <Route path="/avancer/parcours/jour/:jour" element={<PaidRoute><PageTransition><ParcoursJourPage /></PageTransition></PaidRoute>} />
        <Route path="/avancer/parcours/semaine/:semaine/bilan" element={<PaidRoute><PageTransition><ParcoursBilanPage /></PageTransition></PaidRoute>} />
        <Route path="/aller-plus-loin" element={<PageTransition><AllerPlusLoin /></PageTransition>} />


        <Route path="/post-flow" element={<ProtectedRoute><PageTransition><PostFlow /></PageTransition></ProtectedRoute>} />
        <Route path="/paywall" element={<PageTransition><Paywall /></PageTransition>} />
        <Route path="/pack-sante-familial" element={<PageTransition><PackSanteFamilial /></PageTransition>} />
        <Route path="/charge-mentale" element={<PageTransition><ChargeMentale /></PageTransition>} />
        <Route path="/comparaison" element={<PageTransition><Comparison /></PageTransition>} />
        <Route path="/appli-organisation-familiale" element={<PageTransition><AppliOrganisationFamiliale /></PageTransition>} />
        <Route path="/auth" element={<PageTransition><Auth /></PageTransition>} />
        <Route path="/connexion" element={<PageTransition><Auth /></PageTransition>} />
        <Route path="/invitation" element={<PageTransition><Invitation /></PageTransition>} />
        <Route path="/payment-success" element={<PageTransition><PaymentSuccess /></PageTransition>} />
        <Route path="/payment-pending" element={<PageTransition><PaymentPending /></PageTransition>} />
        <Route path="/payment-canceled" element={<PageTransition><PaymentCanceled /></PageTransition>} />
        <Route path="/profil" element={<PaidRoute><PageTransition><Profil /></PageTransition></PaidRoute>} />
        <Route path="/profil/style" element={<PaidRoute><PageTransition><ProfilStyle /></PageTransition></PaidRoute>} />
        <Route path="/parametres" element={<PageTransition><Parametres /></PageTransition>} />
        <Route path="/reset-password" element={<PageTransition><ResetPassword /></PageTransition>} />
        <Route path="/set-password" element={<PageTransition><SetPassword /></PageTransition>} />
        <Route path="/activation-compte" element={<PageTransition><ActivationCompte /></PageTransition>} />
        <Route path="/cgv" element={<PageTransition><CGV /></PageTransition>} />
        <Route path="/confidentialite" element={<PageTransition><Confidentialite /></PageTransition>} />
        <Route path="/mentions-legales" element={<PageTransition><MentionsLegales /></PageTransition>} />
        <Route path="/urgence" element={<PaidRoute><PageTransition><Emergency /></PageTransition></PaidRoute>} />

        <Route path="/sante" element={<PaidRoute><PageTransition><Sante /></PageTransition></PaidRoute>} />
        <Route path="/sante/rendez-vous" element={<PaidRoute><PageTransition><SanteRendezVous /></PageTransition></PaidRoute>} />
        <Route path="/sante/medicaments" element={<PaidRoute><PageTransition><SanteMedicaments /></PageTransition></PaidRoute>} />
        <Route path="/sante/fiche-medicale" element={<PaidRoute><PageTransition><SanteFicheMedicale /></PageTransition></PaidRoute>} />
        <Route path="/sante/profils-familiaux" element={<PaidRoute><PageTransition><SanteProfilsFamiliaux /></PageTransition></PaidRoute>} />
        <Route path="/sante/bien-etre" element={<PaidRoute><PageTransition><SanteBienEtre /></PageTransition></PaidRoute>} />
        <Route path="/sante/ressources" element={<PaidRoute><PageTransition><SanteRessources /></PageTransition></PaidRoute>} />
        <Route path="/fiche-urgence/:token" element={<PageTransition><FicheUrgencePublique /></PageTransition>} />
        <Route path="/document-partage" element={<PageTransition><DocumentPartage /></PageTransition>} />
        <Route path="/unsubscribe" element={<PageTransition><Unsubscribe /></PageTransition>} />
        <Route path="/admin/premium-log" element={<AdminRoute><PageTransition><PremiumActivationLogPage /></PageTransition></AdminRoute>} />
        <Route path="/admin/premium-audit" element={<AdminRoute><PageTransition><PremiumAuditListPage /></PageTransition></AdminRoute>} />
        <Route path="/admin/webhook-anomalies" element={<AdminRoute><PageTransition><WebhookAnomaliesPage /></PageTransition></AdminRoute>} />
        <Route path="/admin/commandes-29" element={<AdminRoute><PageTransition><FounderOrdersPage /></PageTransition></AdminRoute>} />
        <Route path="/admin/pending-emails" element={<AdminRoute><PageTransition><PendingEmailsAdminPage /></PageTransition></AdminRoute>} />
        <Route path="/admin/communaute-moderation" element={<AdminRoute><PageTransition><CommunauteModeration /></PageTransition></AdminRoute>} />
        <Route path="/admin/ambassador-payouts" element={<Navigate to="/profil" replace />} />
        <Route path="/lies-autrement" element={<PaidRoute><PageTransition><LiesAutrementHome /></PageTransition></PaidRoute>} />
        <Route path="/lies-autrement/lsf" element={<PaidRoute><PageTransition><LsfHome /></PageTransition></PaidRoute>} />
        <Route path="/lies-autrement/lsf/:themeSlug" element={<PaidRoute><PageTransition><LsfTheme /></PageTransition></PaidRoute>} />
        <Route path="/lies-autrement/signes-nouveaux" element={<PaidRoute><PageTransition><SignesNouveaux /></PageTransition></PaidRoute>} />
        <Route path="/lies-autrement/lsf-flashcards" element={<PaidRoute><PageTransition><LsfFlashcards /></PageTransition></PaidRoute>} />
        <Route path="/signes" element={<Navigate to="/lies-autrement/signes-nouveaux" replace />} />
        <Route path="/lies-autrement/ressources" element={<PaidRoute><PageTransition><RessourcesPage /></PageTransition></PaidRoute>} />
        <Route path="/lies-autrement/crise" element={<PaidRoute><PageTransition><CrisePage /></PageTransition></PaidRoute>} />
        <Route path="/lies-autrement/journal" element={<PaidRoute><PageTransition><JournalPage /></PageTransition></PaidRoute>} />
        <Route path="/lies-autrement/communaute" element={<ProtectedRoute><PageTransition><CommunautePage /></PageTransition></ProtectedRoute>} />
        <Route path="/lies-autrement/activites" element={<PaidRoute><PageTransition><ActivitesPage /></PageTransition></PaidRoute>} />
        <Route path="/comment-tu-te-sens" element={<PaidRoute><PageTransition><FeelingsHome /></PageTransition></PaidRoute>} />
        <Route path="/comment-tu-te-sens/historique" element={<PaidRoute><PageTransition><FeelingsHistory /></PageTransition></PaidRoute>} />
        <Route path="/ancrage" element={<Navigate to="/aujourdhui" replace />} />
        <Route path="/ancrage/enfants" element={<Navigate to="/famille" replace />} />
        <Route path="/ancrage/documents" element={<Navigate to="/famille/coffre" replace />} />
        <Route path="/ancrage/ia" element={<Navigate to="/autonomie/studio" replace />} />
        <Route path="/ancrage/profil" element={<Navigate to="/profil" replace />} />

        {/* Hubs — needs-based architecture */}
        <Route path="/bienvenue" element={<ProtectedRoute><PageTransition><Onboarding /></PageTransition></ProtectedRoute>} />
        <Route path="/aujourdhui" element={<PaidRoute><PageTransition><Aujourdhui /></PageTransition></PaidRoute>} />
        <Route path="/bilan-journee" element={<PaidRoute><PageTransition><BilanJournee /></PageTransition></PaidRoute>} />
        <Route path="/pulse/vider-ma-tete" element={<PaidRoute><PageTransition><ViderMaTete /></PageTransition></PaidRoute>} />
        <Route path="/pulse/mon-rythme" element={<PaidRoute><PageTransition><MonRythme /></PageTransition></PaidRoute>} />
        <Route path="/moi" element={<PaidRoute><PageTransition><Moi /></PageTransition></PaidRoute>} />
        <Route path="/moi/apaisement" element={<PaidRoute><PageTransition><MoiApaisement /></PageTransition></PaidRoute>} />
        <Route path="/moi/chemin" element={<PaidRoute><PageTransition><MoiChemin /></PageTransition></PaidRoute>} />
        <Route path="/moi/emotions" element={<PaidRoute><PageTransition><MoiEmotions /></PageTransition></PaidRoute>} />
        <Route path="/moi/objectifs" element={<PaidRoute><PageTransition><MoiObjectifs /></PageTransition></PaidRoute>} />
        <Route path="/moi/habitudes" element={<PaidRoute><PageTransition><MoiHabitudes /></PageTransition></PaidRoute>} />
        <Route path="/business" element={<PaidRoute><PageTransition><Business /></PageTransition></PaidRoute>} />
        <Route path="/business/:tab" element={<PaidRoute><PageTransition><Business /></PageTransition></PaidRoute>} />
        <Route path="/moi/badges" element={<PaidRoute><PageTransition><MesBadges /></PageTransition></PaidRoute>} />
        <Route path="/moi/journal" element={<Navigate to="/lies-autrement/journal" replace />} />
        <Route path="/parcours" element={<Navigate to="/moi/apaisement" replace />} />
        <Route path="/danger" element={<Navigate to="/moi/apaisement" replace />} />
        <Route path="/autonomie" element={<PaidRoute><PageTransition><Autonomie /></PageTransition></PaidRoute>} />
        <Route path="/autonomie/studio" element={<PaidRoute><PageTransition><StudioHome /></PageTransition></PaidRoute>} />
        <Route path="/autonomie/bibliotheque" element={<PaidRoute><PageTransition><Bibliotheque /></PageTransition></PaidRoute>} />
        <Route path="/autonomie/pdf" element={<PaidRoute><PageTransition><GenerateurPdf /></PageTransition></PaidRoute>} />
        <Route path="/autonomie/mes-supports" element={<PaidRoute><PageTransition><MesSupports /></PageTransition></PaidRoute>} />

        <Route path="/autonomie/assistant" element={<PaidRoute><PageTransition><Assistant /></PageTransition></PaidRoute>} />

        <Route path="/autonomie/situation" element={<PaidRoute><PageTransition><SituationPage /></PageTransition></PaidRoute>} />
        <Route path="/autonomie/choix" element={<PaidRoute><PageTransition><ChoixVisuelPage /></PageTransition></PaidRoute>} />
        <Route path="/autonomie/support/:supportId" element={<PaidRoute><PageTransition><SupportEditor /></PageTransition></PaidRoute>} />
        <Route path="/autonomie/crise" element={<Navigate to="/lies-autrement/crise" replace />} />
        <Route path="/ressources/demarches" element={<PaidRoute><PageTransition><Demarches /></PageTransition></PaidRoute>} />
        <Route path="/ressources" element={<PaidRoute><PageTransition><Ressources /></PageTransition></PaidRoute>} />
        <Route path="/recherche" element={<PaidRoute><PageTransition><RechercheGlobale /></PageTransition></PaidRoute>} />
        <Route path="/mon-eclosia" element={<PaidRoute><PageTransition><MonEclosia /></PageTransition></PaidRoute>} />
        <Route path="/mes-espaces" element={<PaidRoute><PageTransition><MesEspaces /></PageTransition></PaidRoute>} />
        <Route path="/plus" element={<PaidRoute><PageTransition><PlusHub /></PageTransition></PaidRoute>} />
        <Route path="/plus/organisation" element={<Navigate to="/organisation" replace />} />
        <Route path="/plus/budget" element={<Navigate to="/budget" replace />} />
        <Route path="/plus/courses" element={<Navigate to="/organisation" replace />} />
        <Route path="/plus/sante" element={<Navigate to="/sante" replace />} />
        <Route path="/plus/ressources" element={<Navigate to="/ressources" replace />} />
        <Route path="/plus/communaute" element={<Navigate to="/lies-autrement/communaute" replace />} />
        <Route path="/plus/profil" element={<Navigate to="/profil" replace />} />
        <Route path="/plus/impact" element={<Navigate to="/" replace />} />
        <Route path="/checkin" element={<Navigate to="/moi/emotions" replace />} />
        <Route path="/historique" element={<PaidRoute><PageTransition><Historique /></PageTransition></PaidRoute>} />
        <Route path="/statistiques" element={<PaidRoute><PageTransition><Statistiques /></PageTransition></PaidRoute>} />
        <Route path="/frise-evolution" element={<PaidRoute><PageTransition><FriseEvolution /></PageTransition></PaidRoute>} />

        <Route path="/portrait-transformation" element={<PaidRoute><PageTransition><PortraitTransformation /></PageTransition></PaidRoute>} />
        <Route path="/livre-reconstruction" element={<PaidRoute><PageTransition><LivreReconstruction /></PageTransition></PaidRoute>} />

        <Route path="/mon-impact" element={<Navigate to="/" replace />} />
        <Route path="/ambassadrice/contrat" element={<Navigate to="/" replace />} />
        <Route path="/budget" element={<PaidRoute><PageTransition><Budget /></PageTransition></PaidRoute>} />
        <Route path="/coffre" element={<Navigate to="/famille/coffre" replace />} />
        <Route path="/organisation" element={<PaidRoute><PageTransition><Organisation /></PageTransition></PaidRoute>} />

        <Route path="/famille" element={<PaidRoute><PageTransition><Famille /></PageTransition></PaidRoute>} />
        <Route path="/famille/coffre" element={<PaidRoute><PageTransition><Coffre /></PageTransition></PaidRoute>} />
        <Route path="/famille/:profileId" element={<PaidRoute><PageTransition><FicheMembre /></PageTransition></PaidRoute>} />

        <Route path="/famille/:profileId/carnet" element={<PaidRoute><PageTransition><CarnetMedical /></PageTransition></PaidRoute>} />
        <Route path="/famille/:profileId/documents" element={<PaidRoute><PageTransition><DocumentsProfil /></PageTransition></PaidRoute>} />
        <Route path="/famille/:profileId/ordonnances" element={<PaidRoute><PageTransition><OrdonnancesProfil /></PageTransition></PaidRoute>} />
        <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
        <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
          </Routes>
        </RoutesWrapper>
      </AnimatePresence>
      <RestartTourButton />
      <NextActionBadge />
      <DayNightToggle />
      <BottomNav />
    </RouteTransitionProvider>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <DiscoveryProvider>
        <PreferencesSync>
          <TooltipProvider>
            <SplashScreen />
            <Toaster />
            <Sonner />
            <GentleCelebration />

            <BrowserRouter>

              <AnimatedRoutes />
            </BrowserRouter>
          </TooltipProvider>
        </PreferencesSync>
      </DiscoveryProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
