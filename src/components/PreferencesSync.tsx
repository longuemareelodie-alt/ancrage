import { useEffect, type ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { clearInterfacePrefs, useInterfacePrefs } from "@/lib/interfacePrefs";
import { loadSpaces } from "@/lib/spaces";

/** Recharge les préférences à la connexion et les oublie à la déconnexion. */
export default function PreferencesSync({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { reduceMotion } = useInterfacePrefs();
  const uid = user?.id;

  useEffect(() => {
    if (loading) return;
    if (!uid) return clearInterfacePrefs();
    void loadSpaces().catch(() => undefined);
  }, [uid, loading]);

  return <MotionConfig reducedMotion={reduceMotion ? "always" : "never"}>{children}</MotionConfig>;
}
