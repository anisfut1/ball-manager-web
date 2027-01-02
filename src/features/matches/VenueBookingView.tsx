import Link from "next/link";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { ClubLogo } from "@/components/ui/Logo";
import { cn } from "@/components/ui/cn";
import type { TeamDto } from "@/lib/api/clubs";
import type { ListMatchesParams, MatchListItemDto } from "@/lib/api/matches";
import { teamDisplayName } from "@/features/team-life/labels";
import { displayName } from "@/lib/ui/display-name";
import { AutoPrintBooking, PrintBookingButton } from "./PrintBookingButton";
import { buildBookingGrid, monthKey, monthRange, parseBookingMonth, shiftMonth, shortVenue, type BookingCell } from "./venue-booking";

const arrow = "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-raised text-foreground transition-colors duration-150 hover:bg-surface-hover [&_svg]:size-5";

/**
 * « Réservation de salle » (demande du 2026-10-20) : le planning mensuel des matchs, une ligne par jour de week-end, une
 * colonne par équipe, l'heure dans la case, à exporter en PDF paysage pour réserver les gymnases. La même page pour
 * l'espace du club et, côté licenciés, pour un coordinateur (plan 39) : seule l'origine des matchs change.
 */
export async function VenueBookingView({ base, query, club, timeZone, load }: { /** Page Matchs d'où l'on vient : `/c/demo/matchs`. */ base: string; query: Record<string, string | string[] | undefined>; club: { name: string; logoUrl: string | null }; timeZone: string; load: { teams: () => Promise<TeamDto[]>; matches: (params: ListMatchesParams) => Promise<MatchListItemDto[]> } }) {
  const now = new Date();
  const { year, month } = parseBookingMonth(typeof query.mois === "string" ? query.mois : undefined, timeZone, now);
  const today = parseBookingMonth(undefined, timeZone, now);
  const homeOnly = query.lieu !== "tous";
  const pdf = query.pdf === "1";

  const [teams, matches] = await Promise.all([load.teams(), load.matches(monthRange(year, month))]);
  // Le nom que portent ses matchs (« U15 (F) ») : sinon une équipe aurait deux colonnes, dont une vide.
  const grid = buildBookingGrid({ matches, teams: teams.filter((t) => t.active).map(teamDisplayName), year, month, timeZone, homeOnly });

  const href = (target: { year: number; month: number }, lieu = homeOnly ? null : "tous") => `${base}/reservation-salle?mois=${monthKey(target.year, target.month)}${lieu ? `&lieu=${lieu}` : ""}`;
  const current = { year, month };
  const clubName = club.name;
  const generatedAt = now.toLocaleDateString("fr-FR", { timeZone, day: "numeric", month: "long", year: "numeric" });

  return (
    <PageContainer width="wide">
      {pdf ? <AutoPrintBooking /> : null}
      <div className="booking-screen-only flex flex-col gap-5">
        <PageHeader
          back={{ href: base, label: "Matchs" }}
          title="Réservation de salle"
          description="Le planning du mois, équipe par équipe, à envoyer pour réserver les gymnases"
          actions={<PrintBookingButton />}
        />

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <SegmentedControl
            label="Matchs affichés"
            className="w-full md:w-[16rem]"
            items={[
              { href: href(current, null), label: "À domicile", active: homeOnly },
              { href: href(current, "tous"), label: "Tous", active: !homeOnly },
            ]}
          />
          <nav aria-label="Choisir le mois" className="flex flex-col items-center gap-1 md:w-[21.5rem]">
            <div className="flex w-full items-center gap-2">
              <Link href={href(shiftMonth(year, month, -1))} scroll={false} aria-label="Mois précédent" className={arrow}>
                <ChevronLeft aria-hidden />
              </Link>
              <p className="min-w-0 flex-1 text-center leading-tight">
                <span className="block text-lg font-semibold tracking-[-0.024em] text-foreground">{grid.monthLabel}</span>
                <span className="text-sm text-muted">{grid.matchCount ? `${grid.matchCount} match${grid.matchCount > 1 ? "s" : ""}` : "Aucun match"}</span>
              </p>
              <Link href={href(shiftMonth(year, month, 1))} scroll={false} aria-label="Mois suivant" className={arrow}>
                <ChevronRight aria-hidden />
              </Link>
            </div>
            {monthKey(year, month) !== monthKey(today.year, today.month) ? (
              <Link href={href(today)} scroll={false} className={buttonClasses({ variant: "ghost", size: "sm", className: "min-h-11 md:min-h-9" })}>
                Ce mois-ci
              </Link>
            ) : null}
          </nav>
        </div>
      </div>

      <section className="booking-sheet mt-5 overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface-raised shadow-2">
        <header className="booking-head flex flex-wrap items-center gap-x-4 gap-y-3 bg-accent px-5 py-4 text-accent-ink">
          <ClubLogo name={clubName} src={club.logoUrl} size="md" className="bg-white" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium opacity-80">{clubName} · Planning des matchs</p>
            <h2 className="text-2xl font-medium leading-tight">{grid.monthLabel}</h2>
          </div>
          <div className="w-full text-xs leading-relaxed opacity-90 sm:w-auto sm:text-right">
            <p className="font-medium">{homeOnly ? "Matchs à domicile" : "Tous les matchs"}</p>
            <p>
              {grid.matchCount} match{grid.matchCount > 1 ? "s" : ""}
              {grid.mainVenue ? ` · ${shortVenue(grid.mainVenue)} sauf mention` : ""}
            </p>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="booking-table w-full border-collapse text-center text-[13px]">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 min-w-28 border-b border-r border-border bg-surface px-3 py-2.5 text-left text-[11px] font-medium text-subtle">
                  Jour
                </th>
                {grid.teams.map((team) => (
                  <th key={team} scope="col" className="min-w-[4.5rem] border-b border-r border-border bg-accent-soft px-1.5 py-2.5 text-xs font-medium text-accent-text last:border-r-0">
                    {team}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.days.map((day) => {
                const weekend = day.weekday === 0 || day.weekday === 6;
                const empty = Object.keys(day.cells).length === 0;
                return [
                  day.startsWeek ? (
                    <tr key={`${day.key}-gap`} aria-hidden className="booking-gap">
                      <td colSpan={grid.teams.length + 1} className="h-2 bg-surface" />
                    </tr>
                  ) : null,
                  <tr key={day.key} className={cn(empty && "booking-empty")}>
                    <th scope="row" className={cn("sticky left-0 z-10 border-b border-r border-border px-3 py-2 text-left font-medium whitespace-nowrap", weekend ? "bg-surface-raised text-foreground" : "bg-warning-soft text-foreground")}>
                      {day.label}
                    </th>
                    {grid.teams.map((team) => (
                      <td key={team} className="border-b border-r border-border px-1 py-1.5 align-middle last:border-r-0">
                        {(day.cells[team] ?? []).map((cell) => (
                          <Cell key={cell.matchId} cell={cell} base={base} />
                        ))}
                      </td>
                    ))}
                  </tr>,
                ];
              })}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-5 py-3 text-[11px] text-subtle">
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden className="size-3.5" />
            {grid.mainVenue ? `Gymnase principal : ${grid.mainVenue.split(/\s[—–-]\s|,/)[0]}. Autre salle indiquée sous l'heure.` : "Salle indiquée sous l'heure quand elle diffère."}
          </span>
          <span>Généré le {generatedAt} · Ball Manager · horaires FFBB/FBI</span>
        </footer>
      </section>

      {grid.matchCount === 0 ? <p className="booking-screen-only mt-4 text-center text-sm text-muted">Aucun match programmé ce mois-ci{homeOnly ? " à domicile" : ""}.</p> : null}
    </PageContainer>
  );
}

function Cell({ cell, base }: { cell: BookingCell; base: string }) {
  const off = cell.status === "cancelled" || cell.status === "postponed";
  return (
    <Link
      href={`${base}/${cell.matchId}`}
      title={cell.opponent ? `contre ${displayName(cell.opponent)}` : undefined}
      className={cn(
        "booking-cell mx-auto my-0.5 flex w-fit min-w-12 flex-col items-center rounded-md px-2 py-1 leading-tight",
        !cell.isHome ? "border border-dashed border-border-strong text-muted" : cell.venue ? "bg-warning-soft text-foreground" : "bg-accent-soft text-accent-text",
        off && "line-through opacity-60",
      )}
    >
      <span className="text-[13px] font-medium">{cell.time}</span>
      {cell.venue ? <span className="text-[10px] font-medium">{cell.venue}</span> : null}
    </Link>
  );
}
