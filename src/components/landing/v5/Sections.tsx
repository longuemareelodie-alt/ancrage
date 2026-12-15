import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import KlarnaPayButton from "@/components/KlarnaPayButton";
import { FOUNDING_TIERS, getFoundingTier } from "@/lib/foundingFamilies";
import { formatEurAmount } from "@/lib/premiumOffer";
import { track, useSectionView } from "@/lib/landingAnalytics";
import lapin from "@/assets/nanah/lapin-vente.webp.asset.json";
import famille from "@/assets/famille/IMG_2117.jpg.asset.json";
import fondatriceVideo from "@/assets/video/eclosia-fondatrice-son5.mp4.asset.json";
import { priceLabel, useFoundingOffer } from "../v4/kit";
import { Phone, ScreenBusiness, ScreenChild, ScreenDump, ScreenToday, ScreenTodayKO } from "./Phone";

type CTA = { onCTA: (promoCode?: string) => void; loading: boolean };

/* ---------- Bouton pilule avec le prix collé (signature de la page) ---------- */
export const PillCTA = ({
  onCTA,
  loading,
  from,
  label = "Je commence",
}: CTA & { from: string; label?: string }) => {
  const price = priceLabel(useFoundingOffer());
  return (
    <button
      onClick={() => {
        track("founder_cta_click", { from });
        track("checkout_start", { from });
        onCTA();
      }}
      disabled={loading}
      className="landing-cta group inline-flex items-center gap-3 rounded-full p-1.5 pl-6 transition-transform hover:-translate-y-[1px] disabled:opacity-60"
    >
      <span className="inline-flex items-center gap-2 text-[15px] font-semibold">
        {label}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
      <span className="rounded-full bg-night px-4 py-2.5 text-[14px] font-semibold text-night-foreground">
        {price ? (
          <>
            {price} <span className="text-[12px] font-normal opacity-75">/ à vie</span>
          </>
        ) : (
          "Accès à vie"
        )}
      </span>
    </button>
  );
};

/* ---------- Réassurance (trois faits, toujours vrais) ---------- */
export const Reassurance = ({ className = "" }: { className?: string }) => (
  <ul className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[13px] text-night-foreground/75 ${className}`}>
    {["Paiement unique", "Accès à vie", "Sans abonnement"].map((t) => (
      <li key={t} className="inline-flex items-center gap-1.5">
        <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        {t}
      </li>
    ))}
  </ul>
);

/* ---------- Hero ---------- */
export const Hero = (p: CTA) => (
  <section className="relative px-5 pt-24 md:pt-28">
    <div className="mx-auto max-w-[1200px] text-center">
      <img
        src={lapin.url}
        alt="Le petit lapin en peluche de Nanãh"
        width={520}
        height={520}
        className="landing-rabbit mx-auto h-28 w-28 md:h-36 md:w-36"
      />
      <h1 className="mt-2 font-wide text-[clamp(2.1rem,7.6vw,4.1rem)] font-bold">
        <span className="mb-4 block font-sans text-[12px] font-semibold uppercase leading-normal tracking-[0.2em] text-night-foreground/70 md:text-[13px]">
          Nanãh, l'appli pour mamans
        </span>
        <span className="block text-night-foreground">Ta tête est pleine.</span>
        <span className="block text-primary">Nanãh fait le tri.</span>
      </h1>
      <p className="mx-auto mt-6 max-w-xl text-[16px] leading-relaxed text-night-foreground/80 md:text-[18px]">
        Ton copilote du quotidien et de ton évolution personnelle. Ta famille, tes enfants, ta santé,
        ta maison, ton budget et toi :{" "}
        <strong className="font-semibold text-night-foreground">une seule prochaine action</strong>, au bon moment.
      </p>
      <div className="mt-8 flex flex-col items-center gap-3.5">
        <PillCTA {...p} from="hero" />
        <Reassurance />
        <p className="text-[13px] text-night-foreground/60">Prête en quelques minutes, sur téléphone, tablette ou ordinateur.</p>
      </div>
    </div>

    <div className="relative mx-auto mt-12 flex h-[430px] max-w-[900px] items-start justify-center overflow-hidden pt-4 [mask-image:linear-gradient(to_bottom,black_75%,transparent)] sm:h-[480px] md:mt-16 md:h-[520px]">
      <Phone className="-mr-16 hidden translate-y-10 -rotate-[8deg] opacity-90 sm:block md:-mr-8">
        <ScreenChild />
      </Phone>
      <Phone className="z-10 translate-y-0">
        <ScreenToday />
      </Phone>
      <Phone className="-ml-16 hidden translate-y-10 rotate-[8deg] opacity-90 sm:block md:-ml-8">
        <ScreenDump />
      </Phone>
    </div>
  </section>
);

/* ---------- Tu te reconnais ? ---------- */
const SITUATIONS = [
  "Tu penses à tout, pour tout le monde.",
  "Tu oublies un rendez-vous malgré tous tes efforts.",
  "Les infos de tes enfants sont éparpillées partout.",
  "Certains jours, tu n'as l'énergie pour rien.",
  "Tu n'as plus un moment rien qu'à toi.",
];

export const Reconnais = () => (
  <section id="tu-te-reconnais" className="px-5 pt-20 md:pt-28">
    <div className="mx-auto max-w-xl text-center">
      <h2 className="font-wide text-[clamp(1.7rem,4.6vw,3rem)] font-bold uppercase leading-[1.02]">
        Tu te <span className="text-primary">reconnais ?</span>
      </h2>
      <ul className="mt-7 space-y-2.5 text-left">
        {SITUATIONS.map((t) => (
          <li
            key={t}
            className="landing-card flex items-start gap-3 px-4 py-3.5 text-[15.5px] text-night-foreground/85"
          >
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
            {t}
          </li>
        ))}
      </ul>
      <p className="mt-7 text-[17px] leading-relaxed text-night-foreground md:text-[19px]">
        Tu n'as pas besoin d'en faire plus.{" "}
        <strong className="font-semibold text-primary">Tu as besoin d'être mieux accompagnée.</strong>
      </p>
    </div>
  </section>
);

/* ---------- Mécanisme : 4 états ---------- */
const ETATS = [
  { tone: "sage", e: "🟢", n: "GO", t: "Tu as de l'énergie : ta prochaine action, et deux autres si tu veux." },
  { tone: "peach", e: "🟡", n: "Moyen", t: "Une action de 20 minutes maximum." },
  { tone: "rose", e: "🟠", n: "Saturé", t: "Une action de 10 minutes maximum. Le reste attend." },
  { tone: "lavender", e: "🔴", n: "KO", t: "5 minutes maximum, « M'apaiser » et « Vider ma tête »." },
];

export const Mecanisme = (p: CTA) => (
  <section id="mecanisme" className="px-5 pt-24 md:pt-32">
    <div className="mx-auto max-w-[900px] text-center">
      <p className="font-wide text-[12px] font-bold uppercase tracking-[0.2em] text-primary">Le cœur de Nanãh</p>
      <h2 className="mt-3 font-wide text-[clamp(1.7rem,4.6vw,3rem)] font-bold uppercase leading-[1.02]">
        Même quand tu n'as plus d'énergie, <span className="text-primary">Nanãh sait simplifier.</span>
      </h2>
      <p className="mx-auto mt-4 max-w-lg text-[16px] leading-relaxed text-night-foreground/75">
        Tu dis comment va ta tête. Nanãh te donne <strong className="font-semibold text-night-foreground">une seule prochaine action</strong>, à ta mesure. Tu peux la reporter d'un geste.
      </p>
      <ul className="mt-8 grid gap-3 text-left sm:grid-cols-2">
        {ETATS.map((x) => (
          <li key={x.n} className={`landing-card landing-tone-${x.tone} px-4 py-4`}>
            <p className="text-[16px] font-bold">{x.e} {x.n}</p>
            <p className="mt-1 text-[14.5px] text-night-foreground/75">{x.t}</p>
          </li>
        ))}
      </ul>
      <p className="mx-auto mt-6 max-w-lg text-[15.5px] text-night-foreground/80">
        Et quand tout déborde : <strong className="text-night-foreground">« Vider ma tête »</strong>. Tu écris ou dictes en vrac, Nanãh trie en rendez-vous, tâches et relances.
      </p>
    </div>
  </section>
);

/* ---------- Rappel de l'offre ---------- */
export const RappelOffre = (p: CTA) => (
  <section className="px-5 pt-20 text-center md:pt-28">
    <p className="mx-auto max-w-lg text-[17px] leading-relaxed text-night-foreground md:text-[19px]">
      Tu n'as pas besoin de multiplier les applications.{" "}
      <strong className="font-semibold text-primary">Nanãh rassemble ton quotidien et t'aide à avancer une chose à la fois.</strong>
    </p>
    <div className="mt-6 flex flex-col items-center gap-2.5">
      <PillCTA {...p} from="rappel" />
      <Reassurance />
    </div>
  </section>
);

/* ---------- Blocs numérotés ---------- */
const FEATURES = [
  {
    n: "01",
    label: "Aujourd'hui",
    title: "Une seule chose à faire.",
    text: "Tu dis comment va ta tête. Nanãh sort une seule prochaine action, à ta mesure. Le reste attend sans te peser.",
    gain: "Tu sais quoi faire, même les jours sans énergie.",
    chips: ["GO · Moyen · Saturé · KO", "Reporter", "M'apaiser", "Dictée"],
    screen: <ScreenTodayKO />,
  },
  {
    n: "02",
    label: "Tes enfants",
    title: "L'appli s'adapte à ton enfant.",
    text: "Pictogrammes, photos à lui, questions une par une, lecture à voix haute. Chaque enfant a son profil, ses situations, son évolution.",
    gain: "Un support adapté à ton enfant en quelques minutes, prêt à imprimer.",
    chips: ["Pictogrammes", "Ses photos", "Situations", "Supports à imprimer"],
    screen: <ScreenChild />,
  },
  {
    n: "03",
    label: "Vider ma tête",
    title: "Tu déposes. Elle range.",
    text: "Écris ou dicte tout en vrac. Nanãh trie : rendez-vous, tâches, relances, observations sur tes enfants.",
    gain: "Tu déposes tes pensées, Nanãh les organise.",
    chips: ["Écrire ou dicter", "Tri en un geste", "M'aide maintenant"],
    screen: <ScreenDump />,
  },
  {
    n: "04",
    label: "Business",
    title: "Ton activité, sans charge mentale.",
    text: "Contacts, relances, clientes, équipe. Les relances du jour remontent toutes seules dans ta prochaine action.",
    gain: "Tes relances à suivre remontent dans ta prochaine action.",
    chips: ["Pipeline", "Relances", "Clientes", "Équipe"],
    screen: <ScreenBusiness />,
  },
];

const Chip = ({ children }: { children: React.ReactNode }) => (
  <li className="rounded-full border border-night-foreground/15 bg-card/60 px-3 py-1 text-[12.5px] text-night-foreground/85 dark:bg-transparent">
    {children}
  </li>
);

export const Features = () => (
  <section id="fonctionnalites" className="px-5 pt-24 md:pt-36">
    <div className="mx-auto max-w-[1050px] space-y-20 md:space-y-28">
      {FEATURES.map((f, i) => (
        <article
          key={f.n}
          className={`flex flex-col items-center gap-8 md:flex-row md:gap-16 ${i % 2 ? "md:flex-row-reverse" : ""}`}
        >
          <div className="flex-1 text-center md:text-left">
            <p className="font-wide text-[12px] font-bold uppercase tracking-[0.2em] text-primary">
              {f.n}
              <span className="ml-3 text-night-foreground/60">{f.label}</span>
            </p>
            <h2 className="mt-3 font-wide text-[clamp(1.7rem,4.6vw,3rem)] font-bold uppercase leading-[1.02]">
              {f.title}
            </h2>
            <p className="mx-auto mt-4 max-w-md text-[16px] leading-relaxed text-night-foreground/75 md:mx-0">
              {f.text}
            </p>
            <p className="mx-auto mt-3 max-w-md text-[15.5px] font-semibold text-night-foreground md:mx-0">
              <span className="text-primary">Ce que ça change :</span> {f.gain}
            </p>
            <ul className="mt-5 flex flex-wrap justify-center gap-2 md:justify-start">
              {f.chips.map((c) => (
                <Chip key={c}>{c}</Chip>
              ))}
            </ul>
          </div>
          <Phone>{f.screen}</Phone>
        </article>
      ))}

      <div className="landing-card px-6 py-8 text-center">
        <p className="font-wide text-[12px] font-bold uppercase tracking-[0.2em] text-primary">Et aussi</p>
        <ul className="mt-4 flex flex-wrap justify-center gap-2">
          {[
            "La santé de chacun, sans fouiller",
            "Une fiche d'urgence par QR",
            "Le budget du mois sans casse-tête",
            "Tes papiers au même endroit",
            "Routines visuelles pour les enfants",
            "Un espace rien qu'à toi",
            "Partager avec le papa ou un proche",
            "Six compagnons doux",
          ].map((c) => (
            <Chip key={c}>{c}</Chip>
          ))}
        </ul>
      </div>
    </div>
  </section>
);

/* ---------- Pour toi aussi ---------- */
const POUR_TOI = [
  {
    tone: "rose",
    t: "Un espace rien qu'à toi",
    d: "Ton journal, tes moments d'apaisement et ton portrait du mois. Un coin à toi, loin des listes.",
  },
  {
    tone: "lavender",
    t: "Mon chemin vers moi",
    d: "Huit semaines pour te retrouver, te comprendre et avancer, à ton rythme. La trame est déjà dans l'appli ; les exercices arrivent dans les prochaines mises à jour, incluses dans ton accès.",
  },
  {
    tone: "sage",
    t: "Zéro pression",
    d: "Pas de série à tenir, pas de comparaison, pas de culpabilité. Tu fais une pause, tu reprends quand tu veux.",
  },
];

export const PourToi = () => (
  <section id="pour-toi" className="px-5 pt-24 md:pt-32">
    <div className="mx-auto max-w-[1050px] text-center">
      <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-primary">Et toi, dans tout ça ?</p>
      <h2 className="mt-3 font-wide text-[clamp(1.7rem,4.6vw,3rem)] font-bold">
        Nanãh prend aussi <span className="text-primary">soin de toi.</span>
      </h2>
      <ul className="mt-8 grid gap-3 text-left md:grid-cols-3">
        {POUR_TOI.map((x) => (
          <li key={x.t} className={`landing-card landing-tone-${x.tone} px-5 py-5`}>
            <p className="text-[17px] font-bold text-night-foreground">{x.t}</p>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-night-foreground/75">{x.d}</p>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

/* ---------- Après l'achat : quatre étapes ---------- */
const ETAPES = [
  "Tu paies une fois.",
  "Tu reçois un e-mail pour créer ton mot de passe.",
  "Tu réponds à quelques questions, une par écran.",
  "Ta première prochaine action s'affiche.",
];

export const Etapes = () => (
  <section id="comment-ca-marche" className="px-5 pt-24 md:pt-32">
    <div className="mx-auto max-w-[900px] text-center">
      <h2 className="font-wide text-[clamp(1.7rem,4.6vw,3rem)] font-bold">
        Dans quelques minutes, <span className="text-primary">tu respires.</span>
      </h2>
      <ol className="mt-8 grid gap-3 text-left sm:grid-cols-2">
        {ETAPES.map((t, i) => (
          <li key={t} className="landing-card flex items-center gap-3.5 px-4 py-4">
            <span className="landing-mark text-[34px]" aria-hidden="true">{i + 1}</span>
            <span className="text-[15.5px] text-night-foreground/85">{t}</span>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

/* ---------- Mon histoire ---------- */
export const Histoire = () => {
  const [open, setOpen] = useState(false);
  return (
    <section id="fondatrice" className="px-5 pt-24 md:pt-36">
      <div className="mx-auto grid max-w-[1050px] items-center gap-8 md:grid-cols-[1fr_0.85fr] md:gap-14">
        <div className="text-center md:text-left">
          <p className="font-wide text-[12px] font-bold uppercase tracking-[0.2em] text-primary">Mon histoire</p>
          <h2 className="mt-3 font-wide text-[clamp(1.7rem,4.6vw,3rem)] font-bold uppercase leading-[1.02]">
            Pourquoi j'ai créé Nanãh.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-[16px] leading-relaxed text-night-foreground/80 md:mx-0">
            Je ne voulais pas créer une application de plus. Je voulais créer
            l'endroit que j'aurais aimé avoir quand tout devenait trop lourd à gérer.
          </p>
          <p className="mt-2 text-[14px] text-night-foreground/55">Élodie — fondatrice de Nanãh</p>
          {open && (
            <div className="mx-auto mt-4 max-w-md space-y-3 text-[15px] leading-relaxed text-night-foreground/75 md:mx-0">
              <p>
                Je suis maman de trois enfants, et nous sommes cinq enfants à la
                maison. Mes deux grands vivent avec un trouble du spectre
                autistique, une dyspraxie et une ataxie. Ma dernière est
                asthmatique, et une suspicion de trouble du neurodéveloppement
                est en cours.
              </p>
              <p>
                Vous ne verrez pas les visages de mes enfants, et c'est voulu :
                ce sont mes enfants avant d'être une histoire à raconter.
                Nanãh est née de ce réflexe-là — protéger ce qui compte, et
                tout garder au même endroit.
              </p>
            </div>
          )}
          <button
            onClick={() => setOpen((v) => !v)}
            className="mt-4 text-[14px] font-medium text-primary underline underline-offset-4"
          >
            {open ? "Replier" : "Lire mon histoire →"}
          </button>
        </div>
        <div>
          <div className="overflow-hidden rounded-[1.6rem] bg-night-foreground/10 p-1.5 ring-1 ring-night-foreground/15">
            <video
              src={fondatriceVideo.url}
              poster={famille.url}
              controls
              playsInline
              preload="none"
              className="w-full rounded-[1.2rem]"
            />
          </div>
          <p className="mt-2 text-center text-[12.5px] text-night-foreground/55">
            Une minute et demie, avec le son.
          </p>
        </div>
      </div>
    </section>
  );
};

/* ---------- Tarif ---------- */
const AVANTAGES = [
  "Tous les espaces : Aujourd'hui, Famille, Autonomie, Santé, Organisation, Moi, Business",
  "Une fiche complète par enfant, avec pictogrammes et situations",
  "Des supports visuels à imprimer, adaptés à chaque enfant",
  "La fiche d'urgence par QR et le dossier santé de la famille",
  "Toutes les futures mises à jour incluses, sans supplément",
  "Aucun abonnement, aucun renouvellement automatique",
];

export const Prix = ({ onCTA, loading }: CTA) => {
  const [promo, setPromo] = useState("");
  const promoOk = promo.trim().toUpperCase() === "ELO19";
  const offer = useFoundingOffer();
  const price = priceLabel(offer);
  const tier = getFoundingTier(offer?.tierKey);
  const viewRef = useSectionView("pricing_view");

  return (
    <section id="tarif" className="px-5 pt-24 md:pt-36">
      <div ref={viewRef} className="mx-auto max-w-[1050px]">
        <div className="text-center">
          <h2 className="font-wide text-[clamp(1.7rem,4.6vw,3rem)] font-bold uppercase leading-[1.02]">
            Tu paies une fois. <span className="text-primary">C'est tout.</span>
          </h2>
          <ul className="mx-auto mt-6 max-w-lg space-y-2 text-[16px] text-night-foreground/80">
            <li><strong className="text-night-foreground">Un seul paiement :</strong> {price ?? "le tarif fondateur"}</li>
            <li><strong className="text-night-foreground">Accès à vie :</strong> l'appli et ses mises à jour</li>
            <li><strong className="text-night-foreground">Aucun abonnement,</strong> aucun renouvellement automatique</li>
          </ul>
        </div>

        <div className="mx-auto mt-10 max-w-md rounded-[2rem] bg-background p-6 text-center text-foreground shadow-[0_40px_90px_-40px_hsl(var(--primary)/0.55)] md:p-8">
          <p className="font-wide text-[11px] font-bold uppercase tracking-[0.2em] text-primary-dark">
            {tier.emoji} {tier.label}
          </p>
          <p className="mt-3 font-wide text-[clamp(2.6rem,9vw,3.6rem)] font-bold leading-none text-night">
            {promoOk ? "4,50\u00A0€" : price ?? "Accès à vie"}
          </p>
          <p className="mt-1.5 text-[14px] text-muted-foreground">Un seul paiement. Nanãh évolue, ton accès reste acquis.</p>

          <p className="mt-5 text-left text-[12px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Dès l'achat, tu as :
          </p>
          <ul className="mx-auto mt-2 grid gap-1.5 text-left">
            {[...AVANTAGES, ...(tier.badgeLabel ? [`Ton badge ${tier.badgeLabel}, à vie`] : [])].map((a) => (
              <li key={a} className="flex items-start gap-2 text-[14.5px] text-foreground/85">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-dark" aria-hidden="true" />
                {a}
              </li>
            ))}
          </ul>

          <p className="mt-4 text-[12.5px] leading-relaxed text-muted-foreground">
            Le prix monte par paliers à mesure que les familles rejoignent :{" "}
            {FOUNDING_TIERS.map((t) => formatEurAmount(t.priceCents / 100)).join(" → ")}.
            Le prix affiché est celui que tu paies aujourd'hui, une seule fois.
            {offer?.isLimited && offer.remainingAtThisPrice !== null && offer.remainingAtThisPrice > 0 && (
              <>
                {" "}Encore {offer.remainingAtThisPrice}{" "}
                {offer.remainingAtThisPrice > 1 ? "places" : "place"} à ce prix.
              </>
            )}
          </p>

          <label className="mx-auto mt-4 block max-w-xs text-left">
            <span className="text-[12px] text-muted-foreground">Code promo</span>
            <input
              value={promo}
              onChange={(e) => setPromo(e.target.value)}
              placeholder="Ton code"
              autoComplete="off"
              className="mt-1 w-full rounded-full border border-border bg-card px-4 py-2.5 text-center text-sm uppercase tracking-wider outline-none focus:ring-2 focus:ring-primary/30"
            />
          </label>

          <button
            onClick={() => {
              track("founder_cta_click", { from: "offre" });
              track("checkout_start", { from: "offre" });
              onCTA(promo.trim() || undefined);
            }}
            disabled={loading}
            className="landing-cta mt-4 inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-night px-6 text-[15px] font-semibold text-night-foreground transition-transform hover:-translate-y-[1px] disabled:opacity-60"
          >
            Je rejoins Nanãh{promoOk ? " — 4,50\u00A0€" : price ? ` — ${price}` : ""}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <p className="mt-3 text-[12px] text-muted-foreground">Paiement sécurisé · Accès immédiat</p>
          <KlarnaPayButton promoCode={promo.trim() || null} className="mt-3 w-full" />
        </div>
      </div>
    </section>
  );
};

/* ---------- Questions ---------- */
type Item = { q: string; text: string; a?: React.ReactNode };
const ITEMS: Item[] = [
  { q: "C'est pour qui ?", text: "Pour les mamans dont la tête est pleine : famille, rendez-vous, enfants, activité. Particulièrement utile quand un enfant a des besoins spécifiques." },
  { q: "C'est réservé aux enfants avec des besoins spécifiques ?", text: "Non. Nanãh sert à toutes les familles. Les outils pour les enfants (pictogrammes, situations, supports) sont là si tu en as besoin, et restent cachés sinon." },
  { q: "Je peux partager avec le papa ou un proche ?", text: "Oui. Tu invites qui tu veux par e-mail (papa, grand-parent, professionnel…). La personne voit seulement ce que tu partages, après avoir accepté l'invitation. Pour la santé, les proches invités peuvent lire mais rien modifier. Tu peux retirer l'accès à tout moment." },
  { q: "Ça marche sur téléphone et ordinateur ?", text: "Oui. Nanãh s'ouvre dans le navigateur, sur téléphone, tablette ou ordinateur. Tu peux l'ajouter à ton écran d'accueil comme une appli." },
  { q: "Il y a de l'intelligence artificielle ?", text: "La prochaine action, le tri de « Vider ma tête » et les situations suivent des règles simples : rien n'est décidé à ta place. L'IA sert seulement à quelques outils précis : la dictée, la lecture à voix haute, la création de supports dans l'Assistant, et la relecture douce de ton journal et de ton portrait du mois." },
  { q: "C'est compliqué ?", text: "Non. Quelques questions au début, une par écran, et Nanãh ne te montre que les espaces dont tu as besoin." },
  { q: "Que se passe-t-il après l'achat ?", text: "1. Tu paies une fois. 2. Tu reçois un e-mail pour créer ton mot de passe. 3. Quelques questions, une par écran, pour choisir ce que Nanãh te propose. 4. Ta première prochaine action s'affiche. Tout est prêt en quelques minutes, sur téléphone, tablette ou ordinateur." },
  { q: "« À vie », ça veut dire quoi ?", text: "Tu paies une seule fois. Aucun abonnement, aucun renouvellement automatique. Toutes les fonctionnalités actuelles et les futures mises à jour sont incluses sans supplément, tant que le service existe. Klarna permet de payer en plusieurs fois si c'est disponible pour toi." },
  {
    q: "Mes données sont protégées ?",
    text: "Tes données sont rattachées à ton compte, chiffrées pendant les échanges, et jamais vendues. Les infos médicales et celles de tes enfants ne sont visibles que par toi et les proches que tu invites. La fiche d'urgence n'affiche que ce que tu choisis. Aucun système n'est infaillible : la politique de confidentialité détaille les mesures.",
    a: (
      <>
        Tes données sont rattachées à ton compte, chiffrées pendant les échanges,
        et jamais vendues. Les infos médicales et celles de tes enfants ne sont
        visibles que par toi et les proches que tu invites. La fiche d'urgence
        n'affiche que ce que tu choisis. Aucun système n'est infaillible :{" "}
        <Link to="/confidentialite" className="underline">la politique de confidentialité</Link> détaille les mesures.
      </>
    ),
  },
  { q: "C'est une application médicale ?", text: "Non. Nanãh ne remplace ni un médecin ni un professionnel de santé. Elle t'aide à organiser et à retrouver les informations." },
  {
    q: "Et le droit de rétractation ?",
    text: "Éclosia est accessible immédiatement après le paiement. En validant ta commande, tu renonces expressément à ton droit de rétractation : aucun remboursement commercial n'est prévu. Les garanties légales restent dues.",
    a: (
      <>
        Éclosia est accessible immédiatement après le paiement. En validant ta
        commande, tu renonces expressément à ton droit de rétractation : aucun
        remboursement commercial n'est prévu. Les garanties légales restent dues —{" "}
        <Link to="/cgv" className="underline">voir les conditions de vente</Link>.
      </>
    ),
  },
];

export const Questions = () => (
  <section id="faq" className="px-5 pt-24 md:pt-36">
    <div className="mx-auto max-w-2xl">
      <h2 className="text-center font-wide text-[clamp(1.7rem,4.6vw,3rem)] font-bold uppercase leading-[1.02]">
        Tes questions.
      </h2>
      <Accordion type="single" collapsible className="mt-8">
        {ITEMS.map((i) => (
          <AccordionItem key={i.q} value={i.q} className="border-night-foreground/15">
            <AccordionTrigger
              onClick={() => track("faq_open", { q: i.q })}
              className="faq-trigger gap-3 py-4 font-sans text-[16px] font-medium text-night-foreground hover:no-underline [&>svg]:shrink-0 [&>svg]:text-night-foreground/60"
            >
              <span className="block flex-1">{i.q}</span>
            </AccordionTrigger>
            <AccordionContent className="pb-4 text-[15px] leading-relaxed text-night-foreground/70">
              {i.a ?? i.text}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: ITEMS.map((i) => ({
            "@type": "Question",
            name: i.q,
            acceptedAnswer: { "@type": "Answer", text: i.text },
          })),
        }),
      }}
    />
  </section>
);

/* ---------- Final ---------- */
export const Final = (p: CTA) => (
  <section id="rejoindre" className="px-5 pb-24 pt-24 text-center md:pb-32 md:pt-36">
    <img src={lapin.url} alt="" width={520} height={520} loading="lazy" className="landing-rabbit mx-auto h-28 w-28 md:h-32 md:w-32" />
    <h2 className="mt-2 font-wide text-[clamp(2rem,7vw,4.2rem)] font-bold">
      Ton Nanãh <span className="block text-primary">t'attend.</span>
    </h2>
    <div className="mt-8 flex flex-col items-center gap-3">
      <PillCTA {...p} from="final" />
      <Reassurance />
      <p className="text-[14px] text-night-foreground/60">
        Déjà membre ?{" "}
        <Link to="/connexion" className="font-medium text-night-foreground underline underline-offset-4">
          Connexion
        </Link>
      </p>
    </div>
  </section>
);
