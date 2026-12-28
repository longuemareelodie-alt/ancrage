import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download, FileText, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { safeViewType } from "@/lib/privateFiles";

type State =
  | { status: "loading" }
  | { status: "invalid" }
  | { status: "error" }
  | { status: "ok"; url: string; type: string; name: string };

const TYPES_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
};

/** Page ouverte depuis un lien de partage, sans compte. */
const DocumentPartage = () => {
  const token = useLocation().hash.replace(/^#/, "");
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    (async () => {
      const { data, error, response } = await supabase.functions.invoke("shared-document", { body: { token } });
      if (cancelled) return;
      if (error || !(data instanceof Blob)) {
        const gone = (error as { context?: Response } | null)?.context?.status === 404;
        setState({ status: gone ? "invalid" : "error" });
        return;
      }
      const name = decodeURIComponent(response?.headers.get("x-file-name") ?? "document");
      const type = safeViewType(TYPES_BY_EXTENSION[name.split(".").pop()?.toLowerCase() ?? ""] ?? "");
      objectUrl = URL.createObjectURL(new Blob([data], { type }));
      setState({ status: "ok", url: objectUrl, type, name });
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token]);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-4 bg-background px-4 py-10 text-foreground">
      <h1 className="flex items-center gap-2 text-xl font-semibold">
        <FileText className="h-5 w-5 text-primary" /> Document partagé
      </h1>
      {state.status === "loading" && <p className="text-sm text-muted-foreground">Chargement…</p>}
      {state.status === "invalid" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" /> Ce lien n'est plus valable. Demande un nouveau lien à la personne qui te l'a envoyé.
        </p>
      )}
      {state.status === "error" && (
        <p className="text-sm text-muted-foreground">Le document n'a pas pu être chargé. Réessaie dans un instant.</p>
      )}
      {state.status === "ok" && (
        <>
          <p className="truncate text-sm font-medium">{state.name}</p>
          {state.type.startsWith("image/") && (
            <img src={state.url} alt={state.name} className="max-h-[70vh] w-full rounded-xl object-contain" />
          )}
          {state.type === "application/pdf" && (
            <iframe src={state.url} title={state.name} className="h-[70vh] w-full rounded-xl border" />
          )}
          <Button asChild>
            <a href={state.url} download={state.name}>
              <Download className="mr-2 h-4 w-4" /> Télécharger
            </a>
          </Button>
        </>
      )}
    </main>
  );
};

export default DocumentPartage;
