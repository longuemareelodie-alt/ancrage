import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle, Sparkles, ArrowRight, Download, Loader2, BookOpen, Compass } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useSyncPaidAccess } from "@/hooks/useSyncPaidAccess";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import logo from "@/assets/logo-ancrage.png";
import { haptic } from "@/lib/feedback";

const PaymentSuccess = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [accessConfirmed, setAccessConfirmed] = useState(false);
  const [searchParams] = useSearchParams();
  const paymentIdFromUrl = searchParams.get("payment_id");
  const [firstName, setFirstName] = useState("");
  const [hasPendingCheckin, setHasPendingCheckin] = useState(false);
  const [latestPaymentId, setLatestPaymentId] = useState<string | null>(paymentIdFromUrl);
  
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  useSyncPaidAccess(accessConfirmed);

  useEffect(() => {
    // Célébration discrète : une vibration douce, jamais de confettis.
    if (accessConfirmed) haptic("success");
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("ancrage:pendingCheckin");
        if (raw) {
          const parsed = JSON.parse(raw) as { emotionId?: string; savedAt?: number };
          if (
            parsed?.emotionId &&
            parsed.savedAt &&
            Date.now() - parsed.savedAt < 2 * 60 * 60 * 1000
          ) {
            setHasPendingCheckin(true);
          }
        }
      } catch {
        // ignore
      }
    }
  }, [accessConfirmed]);

  useEffect(() => {
    if (authLoading) return;
    const pendingUrl = paymentIdFromUrl
      ? `/payment-pending?payment_id=${encodeURIComponent(paymentIdFromUrl)}`
      : "/payment-pending";
    if (!user) {
      navigate(pendingUrl, { replace: true });
      return;
    }
    supabase
      .from("profiles")
      .select("first_name, is_premium")
      .eq("user_id", user.id)
      .single()
      .then(({ data, error }) => {
        if (error || data?.is_premium !== true) {
          navigate(pendingUrl, { replace: true });
          return;
        }
        setAccessConfirmed(true);
        if (data?.first_name) setFirstName(data.first_name);
      });

    // If Mollie returned a payment_id in the URL, prefer it directly so
    // the receipt button shows up immediately. Otherwise fall back to
    // the user's most recent successful payment.
    if (paymentIdFromUrl) return;
    supabase
      .from("premium_activation_log")
      .select("payment_id, raw")
      .eq("user_id", user.id)
      .in("status", ["paid", "already_active"])
      .not("payment_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.payment_id) {
          setLatestPaymentId(data.payment_id);
        }
      });
  }, [user, authLoading, paymentIdFromUrl, navigate]);

  const handleDownloadInvoice = async () => {
    if (!latestPaymentId || downloadingInvoice) return;
    setDownloadingInvoice(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Session expirée");

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
      const res = await fetch(`${supabaseUrl}/functions/v1/generate-invoice`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ paymentId: latestPaymentId }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error || `Erreur ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `facture-ancrage-${latestPaymentId.replace(/^tr_/, "").slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      toast({
        title: "Téléchargement impossible",
        description: e instanceof Error ? e.message : "Réessaie dans un instant.",
        variant: "destructive",
      });
    } finally {
      setDownloadingInvoice(false);
    }
  };

  if (!accessConfirmed) {
    return <div className="flex min-h-screen items-center justify-center bg-background" role="status">Vérification de ton accès…</div>;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="w-full max-w-md space-y-8 text-center"
      >
        <img src={logo} alt="Nanãh" className="mx-auto h-14 w-auto" />

        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.3, type: "spring", stiffness: 200 }}
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/15"
        >
          <CheckCircle className="h-10 w-10 text-primary" />
        </motion.div>

        <div className="space-y-3">
          <h1 className="text-2xl font-bold">
            {firstName ? `Bienvenue, ${firstName} 💛` : "Bienvenue 💛"}
          </h1>
          <p className="text-muted-foreground">
            Ton accès Nanãh est actif. Voici par où commencer.
          </p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.5 }}
          className="rounded-2xl bg-card p-6 shadow-sm space-y-4 text-left"
        >
          <div className="flex items-center justify-center gap-2 text-primary">
            <Sparkles className="h-5 w-5" />
            <p className="font-bold">Tes 3 prochains pas</p>
          </div>
          <ol className="space-y-3 text-sm text-muted-foreground">
            {[
              { n: "1", t: "Pose ton premier check-in", d: "2 minutes pour dire où tu en es aujourd'hui." },
              { n: "2", t: "Découvre ton portrait", d: "Ta première lecture de qui tu es devenue." },
              { n: "3", t: "Choisis une mission", d: "Un petit pas concret, à ton rythme." },
            ].map((step) => (
              <li key={step.n} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                  {step.n}
                </span>
                <span>
                  <span className="block font-medium text-foreground">{step.t}</span>
                  <span className="block">{step.d}</span>
                </span>
              </li>
            ))}
          </ol>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8, duration: 0.5 }}
          className="space-y-3"
        >
          <Link
            to="/checkin"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-8 py-4 text-base font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <BookOpen className="h-4 w-4" />
            {hasPendingCheckin ? "Reprendre mon check-in" : "Commencer mon premier check-in"}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/dashboard"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-8 py-3 text-sm font-medium text-foreground hover:bg-accent"
          >
            <Compass className="h-4 w-4" />
            Explorer mon espace
          </Link>
        </motion.div>


        {latestPaymentId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: 0.5 }}
            className="space-y-2"
          >
            <button
              type="button"
              onClick={handleDownloadInvoice}
              disabled={downloadingInvoice}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-accent disabled:opacity-60"
            >
              {downloadingInvoice ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Télécharger ma facture
            </button>
            <p className="text-[11px] text-muted-foreground">PDF · ANCRAGE</p>
          </motion.div>
        )}

        <p className="text-xs text-muted-foreground">
          Ton corps peut enfin redescendre. Tu es au bon endroit.
        </p>
      </motion.div>
    </div>
  );
};

export default PaymentSuccess;