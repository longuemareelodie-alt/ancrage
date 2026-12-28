import { Fragment, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Wallet,
  FolderLock,
  HeartPulse,
  Users,
  BookHeart,
  Handshake,
  Heart,
  Settings,
  Sprout,
  Search,
  LifeBuoy,
  Briefcase,
  SlidersHorizontal,
  LayoutGrid,
  Puzzle,
} from "lucide-react";
import HubShell, { HubSection } from "@/components/hub/HubShell";
import HubCard from "@/components/hub/HubCard";
import { DayNightButton } from "@/components/DayNightToggle";
import { useInterfacePrefs } from "@/lib/interfacePrefs";

const MENU = [
  { title: "Organisation", cards: [
    { id: "organisation", to: "/organisation", icon: CalendarDays, title: "Calendrier et tâches", desc: "Rendez-vous, rappels, à faire, courses." },
    { id: "budget", to: "/budget", icon: Wallet, title: "Budget", desc: "Mois par mois, factures et dépenses." },
    { id: "coffre", to: "/famille/coffre", icon: FolderLock, title: "Coffre-fort", desc: "Les documents importants du foyer." },
  ] },
  { title: "Famille", cards: [
    { id: "sante", to: "/sante", icon: HeartPulse, title: "Santé de la famille", desc: "Rendez-vous, traitements, fiche d'urgence." },
    { id: "autonomie", to: "/autonomie", icon: Puzzle, title: "Autonomie et supports", desc: "Routines, histoires sociales, cartes visuelles." },
  ] },
  { title: "Activité", cards: [
    { id: "business", to: "/business", icon: Briefcase, title: "Business", desc: "Contacts, relances, clientes. Sans pression." },
  ] },
  { title: "Ressources et communauté", cards: [
    { id: "ressources", to: "/ressources", icon: BookHeart, title: "Ressources", desc: "Neuroatypie, LSF, activités, annuaire." },
    { id: "lies", to: "/lies-autrement", icon: Sprout, title: "Liés autrement", desc: "L'espace des familles qui avancent autrement." },
    { id: "echanges", to: "/lies-autrement/communaute", icon: Users, title: "Échanges", desc: "Parler avec d'autres parents." },
  ] },
];

/**
 * Menu — « Explorer Éclosia ». Tous les outils, classés par univers.
 * Chaque entrée est un raccourci vers l'outil existant : rien n'est recréé ici.
 */
const Plus = () => {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const { hiddenMenu } = useInterfacePrefs();

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/recherche?q=${encodeURIComponent(q.trim())}` : "/recherche");
  };

  return (
    <HubShell
      title="Explorer Nanãh"
      subtitle="Tous tes outils, classés par univers."
      action={<DayNightButton className="mt-1" />}
    >
      <form onSubmit={search} role="search">
        <label className="flex min-h-[52px] items-center gap-3 rounded-[20px] border border-border/70 bg-card px-5 focus-within:border-primary/50">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher un outil, un enfant, un document…"
            aria-label="Rechercher dans Nanãh"
            className="min-w-0 flex-1 bg-transparent py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </label>
      </form>

      {MENU.map(({ title, cards }) => {
        const shown = cards.filter((c) => !hiddenMenu.includes(c.id));
        return shown.length > 0 && (
          <Fragment key={title}>
            <HubSection title={title} />
            {shown.map(({ id, ...card }) => <HubCard key={id} {...card} />)}
          </Fragment>
        );
      })}
      {hiddenMenu.length > 0 && (
        <p className="pt-2 text-xs text-muted-foreground">
          {hiddenMenu.length} module{hiddenMenu.length > 1 ? "s rangés" : " rangé"} hors du Menu.{" "}
          <Link to="/mon-eclosia" className="inline-flex min-h-9 items-center font-semibold underline">Modifier</Link>
        </p>
      )}

      <HubSection title="Mon compte" />
      <HubCard to="/profil" icon={Heart} title="Mon profil" />
      <HubCard to="/mon-eclosia" icon={SlidersHorizontal} title="Personnalisation" desc="Menu, raccourcis, accueil et espaces." />
      <HubCard to="/mes-espaces" icon={LayoutGrid} title="Tous mes espaces" desc="Tout reste là, même masqué." />
      <HubCard to="/parametres" icon={Settings} title="Réglages" desc="Confort de lecture, Copilote, rappels." />
      <HubCard to="/parametres#support" icon={LifeBuoy} title="Support" desc="Une question ? On te répond." />
    </HubShell>
  );
};

export default Plus;
