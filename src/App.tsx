import { forwardRef, ReactNode, lazy, Suspense } from "react";
const SituationPage = lazy(() => import("./pages/autonomie/Situation"));
const ChoixVisuelPage = lazy(() => import("./pages/autonomie/ChoixVisuel"));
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
import ConnectionStatus from "@/components/ConnectionStatus";
import PageLoadBoundary from "@/components/PageLoadBoundary";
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
const Index = lazy(() => import("./pages/Index"));
const RechercheGlobale = lazy(() => import("./pages/RechercheGlobale"));
const Invitation = lazy(() => import("./pages/Invitation"));
import { useAcceptPendingInvitation } from "@/hooks/useAcceptPendingInvitation";
const QuizResultat = lazy(() => import("./pages/QuizResultat"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Emotions = lazy(() => import("./pages/Emotions"));
const EmotionDetail = lazy(() => import("./pages/EmotionDetail"));
const Comprendre = lazy(() => import("./pages/Comprendre"));
const Avancer = lazy(() => import("./pages/Avancer"));
import { ParcoursBilanPage, ParcoursJourPage } from "./pages/ParcoursFiche";
const AllerPlusLoin = lazy(() => import("./pages/AllerPlusLoin"));
const Parcours = lazy(() => import("./pages/Parcours"));

const Auth = lazy(() => import("./pages/Auth"));
const Profil = lazy(() => import("./pages/Profil"));
const ProfilStyle = lazy(() => import("./pages/ProfilStyle"));
const Parametres = lazy(() => import("./pages/Parametres"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const SetPassword = lazy(() => import("./pages/SetPassword"));
const ActivationCompte = lazy(() => import("./pages/ActivationCompte"));
const NotFound = lazy(() => import("./pages/NotFound"));
const CGV = lazy(() => import("./pages/CGV"));
const Confidentialite = lazy(() => import("./pages/Confidentialite"));
const MentionsLegales = lazy(() => import("./pages/MentionsLegales"));
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const PaymentPending = lazy(() => import("./pages/PaymentPending"));
const PaymentCanceled = lazy(() => import("./pages/PaymentCanceled"));
const Checkin = lazy(() => import("./pages/Checkin"));
const Historique = lazy(() => import("./pages/Historique"));
const PostFlow = lazy(() => import("./pages/PostFlow"));
const Paywall = lazy(() => import("./pages/Paywall"));
const Comparison = lazy(() => import("./pages/Comparison"));
const AppliOrganisationFamiliale = lazy(() => import("./pages/AppliOrganisationFamiliale"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
const Emergency = lazy(() => import("./pages/Emergency"));
const Sante = lazy(() => import("./pages/Sante"));
const SanteRendezVous = lazy(() => import("./pages/SanteRendezVous"));
const SanteMedicaments = lazy(() => import("./pages/SanteMedicaments"));
const SanteFicheMedicale = lazy(() => import("./pages/SanteFicheMedicale"));
const SanteProfilsFamiliaux = lazy(() => import("./pages/SanteProfilsFamiliaux"));
const SanteRessources = lazy(() => import("./pages/SanteRessources"));
const Demarches = lazy(() => import("./pages/Demarches"));
const SanteBienEtre = lazy(() => import("./pages/SanteBienEtre"));
const FicheUrgencePublique = lazy(() => import("./pages/FicheUrgencePublique"));
const DocumentPartage = lazy(() => import("./pages/DocumentPartage"));
const CalmeEnClair = lazy(() => import("./pages/CalmeEnClair"));
const PackSanteFamilial = lazy(() => import("./pages/PackSanteFamilial"));
const CarnetMedical = lazy(() => import("./pages/CarnetMedical"));
const DocumentsProfil = lazy(() => import("./pages/DocumentsProfil"));
const OrdonnancesProfil = lazy(() => import("./pages/OrdonnancesProfil"));

const ChargeMentale = lazy(() => import("./pages/ChargeMentale"));
const Danger = lazy(() => import("./pages/Danger"));
const PremiumActivationLogPage = lazy(() => import("./pages/admin/PremiumActivationLog"));
const PremiumAuditListPage = lazy(() => import("./pages/admin/PremiumAuditList"));
const WebhookAnomaliesPage = lazy(() => import("./pages/admin/WebhookAnomalies"));
const PendingEmailsAdminPage = lazy(() => import("./pages/admin/PendingEmails"));
const AmbassadorPayoutsPage = lazy(() => import("./pages/admin/AmbassadorPayouts"));
const FounderOrdersPage = lazy(() => import("./pages/admin/FounderOrders"));
const LiesAutrementHome = lazy(() => import("./pages/lies/LiesAutrementHome"));
const LsfHome = lazy(() => import("./pages/lies/LsfHome"));
const LsfTheme = lazy(() => import("./pages/lies/LsfTheme"));
const SignesNouveaux = lazy(() => import("./pages/lies/SignesNouveaux"));
const LsfFlashcards = lazy(() => import("./pages/lies/LsfFlashcards"));
const RessourcesPage = lazy(() => import("./pages/lies/RessourcesPage"));
const CrisePage = lazy(() => import("./pages/lies/CrisePage"));
const JournalPage = lazy(() => import("./pages/lies/JournalPage"));
const CommunautePage = lazy(() => import("./pages/lies/CommunautePage"));
const ActivitesPage = lazy(() => import("./pages/lies/ActivitesPage"));
const FeelingsHome = lazy(() => import("./pages/feelings/FeelingsHome"));
const FeelingsHistory = lazy(() => import("./pages/feelings/FeelingsHistory"));
const CommunauteModeration = lazy(() => import("./pages/admin/CommunauteModeration"));
const Moi = lazy(() => import("./pages/hubs/Moi"));
const MoiApaisement = lazy(() => import("./pages/hubs/MoiApaisement"));
const MoiChemin = lazy(() => import("./pages/hubs/MoiChemin"));
const Autonomie = lazy(() => import("./pages/hubs/Autonomie"));
const AutonomieStudio = lazy(() => import("./pages/hubs/AutonomieStudio"));
const Ressources = lazy(() => import("./pages/hubs/Ressources"));
const PlusHub = lazy(() => import("./pages/hubs/Plus"));
const PortraitTransformation = lazy(() => import("./pages/PortraitTransformation"));
const LivreReconstruction = lazy(() => import("./pages/LivreReconstruction"));
const FriseEvolution = lazy(() => import("./pages/FriseEvolution"));
const MonImpact = lazy(() => import("./pages/MonImpact"));
const AmbassadriceContrat = lazy(() => import("./pages/AmbassadriceContrat"));
const DevenirAmbassadrice = lazy(() => import("./pages/DevenirAmbassadrice"));

const OAuthConsent = lazy(() => import("./pages/OAuthConsent"));
import { useEffect } from "react";
const Budget = lazy(() => import("./pages/Budget"));
const Coffre = lazy(() => import("./pages/Coffre"));
const Organisation = lazy(() => import("./pages/Organisation"));
const Statistiques = lazy(() => import("./pages/Statistiques"));
const Famille = lazy(() => import("./pages/Famille"));
const Aujourdhui = lazy(() => import("./pages/Aujourdhui"));
const BilanJournee = lazy(() => import("./pages/BilanJournee"));
const ViderMaTete = lazy(() => import("./pages/pulse/ViderMaTete"));
const MonRythme = lazy(() => import("./pages/pulse/MonRythme"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const MonEclosia = lazy(() => import("./pages/MonEclosia"));
const MesEspaces = lazy(() => import("./pages/MesEspaces"));
const MoiEmotions = lazy(() => import("./pages/moi/MoiEmotions"));
const MoiObjectifs = lazy(() => import("./pages/moi/MoiObjectifs"));
const MoiHabitudes = lazy(() => import("./pages/moi/MoiHabitudes"));
const Business = lazy(() => import("./pages/business/Business"));
const FicheMembre = lazy(() => import("./pages/famille/FicheMembre"));
const StudioHome = lazy(() => import("./pages/autonomie/StudioHome"));
const SupportEditor = lazy(() => import("./pages/autonomie/SupportEditor"));
const Bibliotheque = lazy(() => import("./pages/autonomie/Bibliotheque"));
const MesSupports = lazy(() => import("./pages/autonomie/MesSupports"));

const Assistant = lazy(() => import("./pages/autonomie/Assistant"));
const GenerateurPdf = lazy(() => import("./pages/autonomie/GenerateurPdf"));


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
      <ConnectionStatus />

      <GuidedTour />
      <AnimatePresence mode="wait">
        <RoutesWrapper key={location.pathname}>
          <PageLoadBoundary>
          <Suspense fallback={<p role="status" className="mx-auto max-w-lg px-5 py-12 text-center text-sm">J’ouvre ta page…</p>}>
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
          </Suspense>
          </PageLoadBoundary>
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
