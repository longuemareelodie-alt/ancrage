import { useCallback, useEffect, useRef, useState } from "react";
import { createReviewSaveQueue, type ReviewSaveStatus } from "@/lib/reviewSaveQueue";

/**
 * Réponses d'une fiche avec sauvegarde automatique : « Enregistré » ne s'affiche
 * qu'après confirmation du serveur pour la dernière version (file partagée avec le bilan de journée).
 */
export function useAutosavedAnswers<T>(opts: {
  initial: T | undefined;
  persist: (snapshot: T) => Promise<void>;
  resetKey: string;
}) {
  const { initial, persist, resetKey } = opts;
  const [value, setValue] = useState<T | undefined>(undefined);
  const [status, setStatus] = useState<ReviewSaveStatus>("idle");
  const persistRef = useRef(persist);
  persistRef.current = persist;
  const timer = useRef<number>();
  const hydratedKey = useRef<string | null>(null);
  const [queue] = useState(() => createReviewSaveQueue<T>((s) => persistRef.current(s), setStatus));

  useEffect(() => {
    if (initial === undefined || hydratedKey.current === resetKey) return;
    hydratedKey.current = resetKey;
    setValue(initial);
  }, [initial, resetKey]);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    if (queue.pending) await queue.flush();
  }, [queue]);

  /** Change la valeur ; `now` enregistre tout de suite (boutons d'état). */
  const update = useCallback((next: T, now = false) => {
    setValue(next);
    queue.stage(next);
    window.clearTimeout(timer.current);
    if (now) void queue.flush().catch(() => undefined);
    else timer.current = window.setTimeout(() => void queue.flush().catch(() => undefined), 900);
  }, [queue]);

  useEffect(() => {
    const onOnline = () => { if (queue.pending) void queue.flush().catch(() => undefined); };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!queue.pending) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.clearTimeout(timer.current);
      if (queue.pending) void queue.flush().catch(() => undefined);
    };
  }, [queue]);

  return { value, status, update, flush, pending: () => queue.pending };
}
