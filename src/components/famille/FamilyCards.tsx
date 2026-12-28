import { useState } from "react";
import { Link } from "react-router-dom";
import { format, isToday, isTomorrow, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { AlertTriangle, Calendar, ChevronRight, FileText, Phone, Syringe } from "lucide-react";
import type { FamilyMember, SearchResult, UpcomingItem } from "@/lib/familyOverview";

const ICONS = { rdv: Calendar, vaccin: Syringe, document: FileText };

function when(item: UpcomingItem): string {
  const date = parseISO(item.date);
  const day = isToday(date) ? "Aujourd'hui" : isTomorrow(date) ? "Demain" : format(date, "d MMMM", { locale: fr });
  if (item.kind === "document") return item.late ? `Expiré le ${day.toLowerCase()}` : `Expire : ${day.toLowerCase()}`;
  if (item.late) return `À prévoir depuis le ${day.toLowerCase()}`;
  return item.time ? `${day} à ${item.time}` : day;
}

export function UpcomingList({ items, limit = 4, showWho = true }: { items: UpcomingItem[]; limit?: number; showWho?: boolean }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, limit);
  return (
    <div className="space-y-2">
      <ul className="divide-y divide-border/60 rounded-[20px] border border-border/70 bg-card">
        {shown.map((item) => {
          const Icon = ICONS[item.kind];
          return (
            <li key={item.key}>
              <Link to={item.to} className="flex items-center gap-3 px-4 py-3">
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
                  <span className={`block text-xs ${item.late ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                    {[when(item), showWho ? item.who : null, item.shared ? "partagé avec toi" : null].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              </Link>
            </li>
          );
        })}
      </ul>
      {items.length > limit && (
        <button type="button" onClick={() => setAll((v) => !v)} className="min-h-10 px-1 text-xs font-medium text-muted-foreground">
          {all ? "Réduire" : `Tout voir (${items.length})`}
        </button>
      )}
    </div>
  );
}

const Tel = ({ phone, label }: { phone: string; label: string }) => (
  <a href={`tel:${phone}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-semibold text-foreground">
    <Phone className="h-3.5 w-3.5" /> {label}
  </a>
);

/** Les seules informations utiles en urgence, séparées du reste de la fiche. */
export function MemberUrgent({ member }: { member: FamilyMember }) {
  const rows: [string, string][] = (
    [["Allergies", member.allergies], ["Traitements en cours", member.treatments], ["Groupe sanguin", member.bloodType]] as [string, string][]
  ).filter(([, v]) => !!v);
  const hasContacts = !!(member.emergencyName || member.emergencyPhone || member.doctorName || member.doctorPhone);

  return (
    <section aria-label="En cas d'urgence" className="rounded-[20px] border-2 border-destructive/30 bg-card px-5 py-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <AlertTriangle className="h-4 w-4 text-destructive" /> En cas d'urgence
      </h2>
      {!member.healthShared ? (
        <p className="mt-2 text-sm text-muted-foreground">
          La santé de {member.name} n'est pas partagée avec toi. Cela ne veut pas dire qu'il n'y a rien à savoir.
        </p>
      ) : rows.length === 0 && !hasContacts ? (
        <p className="mt-2 text-sm text-muted-foreground">Aucune information d'urgence renseignée.</p>
      ) : (
        <>
          {rows.length > 0 && (
            <dl className="mt-3 space-y-2">
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
                  <dd className="whitespace-pre-wrap text-sm text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {hasContacts && (
            <div className="mt-3 flex flex-wrap gap-2">
              {member.emergencyPhone && <Tel phone={member.emergencyPhone} label={`Urgence : ${member.emergencyName || member.emergencyPhone}`} />}
              {member.doctorPhone && <Tel phone={member.doctorPhone} label={`Médecin : ${member.doctorName || member.doctorPhone}`} />}
              {!member.emergencyPhone && member.emergencyName && <span className="text-xs text-muted-foreground">Urgence : {member.emergencyName}</span>}
              {!member.doctorPhone && member.doctorName && <span className="text-xs text-muted-foreground">Médecin : {member.doctorName}</span>}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function SearchResults({ results }: { results: SearchResult[] }) {
  if (results.length === 0) {
    return <p className="rounded-[20px] border border-dashed border-border px-5 py-6 text-center text-sm text-muted-foreground">Rien trouvé dans ta famille.</p>;
  }
  const groups = [...new Set(results.map((r) => r.group))];
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group}>
          <h2 className="pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{group}</h2>
          <ul className="divide-y divide-border/60 rounded-[20px] border border-border/70 bg-card">
            {results.filter((r) => r.group === group).slice(0, 20).map((r) => (
              <li key={r.key}>
                <Link to={r.to} className="block px-4 py-3">
                  <span className="block truncate text-sm font-medium text-foreground">{r.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[r.who, r.detail, r.shared ? "partagé avec toi" : null].filter(Boolean).join(" · ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
