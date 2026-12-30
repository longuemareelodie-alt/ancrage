import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/** Information seulement : aucune file de données privée sur l'appareil. */
export default function ConnectionStatus() {
  const [online, setOnline] = useState(navigator.onLine);
  const [returned, setReturned] = useState(false);
  useEffect(() => {
    const off = () => { setOnline(false); setReturned(false); };
    const on = () => { setOnline(true); setReturned(true); };
    window.addEventListener("offline", off); window.addEventListener("online", on);
    return () => { window.removeEventListener("offline", off); window.removeEventListener("online", on); };
  }, []);
  if (online && !returned) return null;
  return <div role="status" className="border-b border-border bg-card px-4 py-3 text-center text-sm">
    {!online ? <><WifiOff className="mr-2 inline h-4 w-4" aria-hidden="true" />Connexion interrompue. Garde cet écran ouvert : ce que tu écris n'est pas encore enregistré.</> : <>Connexion retrouvée. Tu peux réessayer l'enregistrement. <button onClick={() => setReturned(false)} className="min-h-11 px-2 font-semibold underline">Fermer</button></>}
  </div>;
}
