import { SectionHeader } from "@/components/ui/PageHeader";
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
    <section aria-labelledby="mes-tables" className="flex flex-col gap-3">
      <SectionHeader id="mes-tables" title="Mes tables" />
      <ul className="surface-card divide-y divide-border px-4 sm:px-5">
        {duties.map(({ match, role }) => {
          const date = new Date(match.matchDatetime!);
          const day = date.toLocaleDateString("fr-FR", { timeZone: timezone, weekday: "long", day: "numeric", month: "long" });
          const time = date.toLocaleTimeString("fr-FR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
          return (
            <li key={`${match.id}:${role}`} className="py-3.5">
              <p className="text-reflow text-[15px] font-semibold text-foreground">
                {TABLE_ROLE_LABELS[role]}, {match.teamName ?? "Équipe"} contre {displayName(match.opponentName) || "adversaire à confirmer"}
              </p>
              <p className="text-reflow text-sm text-muted">
                <span className="inline-block first-letter:uppercase">{day}</span>, {time}, {displayName(match.venueLabel) || "lieu à confirmer"}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
