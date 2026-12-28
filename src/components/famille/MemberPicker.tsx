export type OwnMember = { id: string; first_name: string };

const chip = (active: boolean) =>
  `min-h-9 rounded-full border px-3 text-xs font-medium transition-colors ${
    active ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"
  }`;

/** Choix « Pour qui ? » à la création, ou filtre par membre dans une liste. */
export default function MemberPicker({
  members, value, onChange, label, emptyLabel, hint,
}: {
  members: OwnMember[];
  value: string | null;
  onChange: (id: string | null) => void;
  label: string;
  emptyLabel: string;
  hint?: string;
}) {
  if (members.length === 0) return null;
  return (
    <div>
      <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-medium text-muted-foreground">{label}</span>
        <button type="button" aria-pressed={value === null} onClick={() => onChange(null)} className={chip(value === null)}>
          {emptyLabel}
        </button>
        {members.map((m) => (
          <button key={m.id} type="button" aria-pressed={value === m.id} onClick={() => onChange(m.id)} className={chip(value === m.id)}>
            {m.first_name || "Sans nom"}
          </button>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}
