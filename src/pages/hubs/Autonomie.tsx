import { Sparkles, ShieldAlert, Rainbow, Wand2, Puzzle, Images, ClipboardList, FolderHeart } from "lucide-react";
import HelpNowBlock from "@/components/pulse/HelpNowBlock";
import HubShell from "@/components/hub/HubShell";
import HubCard from "@/components/hub/HubCard";

const Autonomie = () => (
  <HubShell
    title="Autonomie"
    subtitle="Des supports concrets pour l'aider à faire seul, à son rythme."
  >
    <HelpNowBlock next={null} />
    <HubCard
      to="/autonomie/assistant"
      icon={Sparkles}
      title="Assistant Nanãh"
      desc="Décris une situation, les supports se créent pour toi."
    />
    <HubCard
      to="/autonomie/situation"
      icon={Puzzle}
      title="Qu'est-ce que je fais dans cette situation ?"
      desc="Comprendre ce qui s'est passé, ressentir, demander de l'aide."
    />
    <HubCard
      to="/autonomie/choix"
      icon={Images}
      title="Tu préfères quoi ?"
      desc="Montrer 2 à 4 images, l'enfant choisit en touchant."
    />
    <HubCard
      to="/autonomie/studio"
      icon={Wand2}
      title="Studio"
      desc="Créer routines, emplois du temps visuels, récompenses, check-lists."
    />

    <HubCard
      to="/autonomie/mes-supports"
      icon={FolderHeart}
      title="Mes créations"
      desc="Retrouver tes supports enregistrés et tes favoris."
    />
    <HubCard
      to="/ressources/demarches"
      icon={ClipboardList}
      title="Mes démarches"
      desc="Étapes, échéances et documents, à ton rythme."
    />

    <HubCard
      to="/autonomie/crise"
      icon={ShieldAlert}
      title="Gérer une crise"
      desc="Étapes claires, à la maison ou dehors."
    />
    <HubCard
      to="/comment-tu-te-sens"
      icon={Rainbow}
      title="Comment tu te sens ?"
      desc="Aider ton enfant à nommer ses émotions."
    />
    <HubCard
      to="/lies-autrement/activites"
      icon={Sparkles}
      title="Activités & lien"
      desc="Idées par âge et selon les besoins."
    />
  </HubShell>
);

export default Autonomie;
