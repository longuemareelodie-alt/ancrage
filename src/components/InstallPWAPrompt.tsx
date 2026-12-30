import { useEffect, useState } from "react";
import { Download, Share } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Installation proposée dans les Réglages, jamais au-dessus des autres écrans. */
export default function InstallPWAPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(() => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const [message, setMessage] = useState("");
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  useEffect(() => {
    const offered = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); };
    const done = () => { setInstalled(true); setEvent(null); };
    window.addEventListener("beforeinstallprompt", offered);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", offered); window.removeEventListener("appinstalled", done); };
  }, []);
  return (
    <section className="mb-6 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Nanãh sur ton écran d'accueil</h2>
      {installed ? <p className="mt-2 text-sm text-muted-foreground">Tu utilises déjà Nanãh comme une application.</p> : <>
        <p className="mt-2 text-sm text-muted-foreground">Ouvre Nanãh depuis son petit lapin, sans chercher l'adresse. L'accès à tes informations nécessite une connexion.</p>
        {ios ? <p className="mt-3 text-sm">Dans Safari : touche <Share aria-hidden="true" className="inline h-4 w-4" /> Partager, puis « Sur l'écran d'accueil ».</p> : event ? (
          <button className="mt-3 flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground" onClick={async () => {
            try { await event.prompt(); const choice = await event.userChoice; setEvent(null); setMessage(choice.outcome === "accepted" ? "Installation demandée. Ton navigateur te guidera." : "Tu peux l'installer plus tard depuis le menu de ton navigateur."); }
            catch { setMessage("Ouvre le menu de ton navigateur et choisis « Installer l'application » ou « Ajouter à l'écran d'accueil »."); }
          }}><Download aria-hidden="true" className="h-4 w-4" />Installer Nanãh</button>
        ) : <p className="mt-3 text-sm">Dans le menu de ton navigateur, choisis « Installer l'application » ou « Ajouter à l'écran d'accueil », si proposé.</p>}
      </>}
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </section>
  );
}
