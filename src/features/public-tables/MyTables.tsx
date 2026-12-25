import { ClipboardList } from "lucide-react";
import { TABLE_ROLES, TABLE_ROLE_LABELS } from "@/features/tables/role-labels";
import { calledOffLabel, slotOf } from "@/features/tables/table-weeks";
import type { TableAssignmentsForMatchDto } from "@/lib/api/tables";
import { displayName } from "@/lib/ui/display-name";

/** Mes prochaines tables, en haut de la page : poste, date, heure, match et gymnase. Rien si je n'en ai pas. */
export function MyTables({ matches, meId, timezone, now }: { matches: TableAssignmentsForMatchDto[]; meId: string; timezone: string; now: Date }) {
  const duties = matches
    .filter((m) => !calledOffLabel(m) && m.match.matchDatetime !== null && new Date(m.match.matchDatetime) > now)
    .flatMap((m) => TABLE_ROLES.filter((role) => slotOf(m, role)?.licencie.id === meId).map((role) => ({ match: m.match, role })));
  if (duties.length === 0) return null;
  return (
    <section aria-labelledby="mes-tables" className="surface-card p-4">
      <h2 id="mes-tables" className="type-card text-foreground">
        Mes tables
      </h2>
      <ul className="mt-2 flex flex-col gap-3">
        {duties.map(({ match, role }) => {
          const date = new Date(match.matchDatetime!);
          const day = date.toLocaleDateString("fr-FR", { timeZone: timezone, weekday: "long", day: "numeric", month: "long" });
          const time = date.toLocaleTimeString("fr-FR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
          return (
            <li key={`${match.id}:${role}`} className="flex items-start gap-3">
              <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-text [&_svg]:size-4">
                <ClipboardList />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-foreground">
                  {TABLE_ROLE_LABELS[role]}, {day} à {time}
                </span>
                <span className="type-meta block">
                  {match.teamName ?? "Équipe"} contre {displayName(match.opponentName) || "adversaire à confirmer"} · {displayName(match.venueLabel) || "Lieu à confirmer"}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
