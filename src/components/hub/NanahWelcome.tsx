import rabbit from "@/assets/mascots/lapin.png";

/** Presentation only: never changes the account's chosen PULSE companion. */
const NanahWelcome = () => (
  <div className="nanah-welcome" aria-label="Nanãh, à ton rythme">
    <div>
      <p className="text-xl font-semibold tracking-tight text-foreground">Nanãh <span className="text-primary-dark" aria-hidden="true">♡</span></p>
      <p className="mt-1 text-xs text-muted-foreground">À ton rythme, sans pression.</p>
    </div>
    <img src={rabbit} alt="" className="h-20 w-20 object-contain" />
  </div>
);

export default NanahWelcome;