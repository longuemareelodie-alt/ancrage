import { Link } from "react-router-dom";
import { Menu, Settings } from "lucide-react";

/** Shared visual frame only; all controls use existing destinations. */
export default function NanahChrome() {
  return (
    <>
      <div className="nanah-botanicals" aria-hidden="true">
        {["left", "right"].map((side) => (
          <svg key={side} className={`nanah-branch nanah-branch-${side}`} viewBox="0 0 100 220" fill="none">
            <path d="M50 215C53 159 34 83 54 8" stroke="currentColor" strokeWidth="2" />
            {[35, 70, 105, 140, 175].map((y, i) => (
              <g key={y} transform={`translate(50 ${y}) rotate(${i % 2 ? -12 : 12})`}>
                <ellipse cx="-15" cy="-12" rx="10" ry="25" transform="rotate(-40 -15 -12)" fill="currentColor" />
                <ellipse cx="15" cy="8" rx="9" ry="23" transform="rotate(40 15 8)" fill="currentColor" />
              </g>
            ))}
          </svg>
        ))}
      </div>
      <header className="nanah-topbar">
        <Link to="/plus" aria-label="Ouvrir le menu" className="nanah-topbar-control"><Menu size={20} strokeWidth={1.6} /></Link>
        <Link to="/aujourdhui" aria-label="Nanãh, accueil" className="nanah-wordmark">Nanãh<span aria-hidden="true">♡</span></Link>
        <Link to="/parametres" aria-label="Ouvrir les réglages" className="nanah-topbar-control"><Settings size={19} strokeWidth={1.6} /></Link>
      </header>
    </>
  );
}