import rabbit from "@/assets/nanah/reference-rabbit.asset.json";

/** Presentation only: never changes the account's chosen PULSE companion. */
const NanahWelcome = () => (
  <div className="nanah-welcome" aria-label="Nanãh, à ton rythme">
    <div>
      <p className="text-sm font-semibold text-foreground">Un espace rien qu’à toi ♡</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Pour souffler, ressentir et avancer à ton rythme.</p>
    </div>
    <img src={rabbit.url} alt="" className="nanah-rabbit" />
  </div>
);

export default NanahWelcome;