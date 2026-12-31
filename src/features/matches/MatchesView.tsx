import { CalendarSearch, Route } from "lucide-react";
import type { TeamDto } from "@/lib/api/clubs";
import type { MatchListItemDto } from "@/lib/api/matches";
import { EmptyState } from "@/components/ui/States";
import { ButtonLink } from "@/components/ui/Button";
import { AgendaColumn, HomeMatchesAgenda } from "./HomeMatchesAgenda";
import type { MatchCardClub } from "./MatchCard";
import { MatchFilterPanel, PublicMatchFilterPanel } from "./MatchFilterPanel";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { WHEN_OPTIONS, applyMatchFilters, buildFilterHref, calledOffSummary, defaultWeekend, groupMatchesByWeekend, periodCounts, teamOptions, weekendOptions, type MatchFiltersState, type WeekendGroup } from "./match-filters";
import { JourneePicker, type JourneeOption } from "./JourneePicker";
import { formatWeekendLabel } from "@/lib/timezone";

/**
 * Liste des matchs filtrée (vue club ET vue publique — même rendu, seules
 * la source des données et `basePath` diffèrent).
 */
export function MatchesView({
  all,
  teams,
  filters,
  basePath,
  club,
  publicClubSlug,
}: {
  all: MatchListItemDto[];
  teams: TeamDto[];
  filters: MatchFiltersState;
  basePath: string;
  club: MatchCardClub;
  /** Espace public seulement : « Mes équipes » en tête du filtre. */
  publicClubSlug?: string;
}) {
  const matches = applyMatchFilters(all, teams, filters);
  const href = (changes: Partial<MatchFiltersState>) => buildFilterHref(basePath, filters, changes);
  const options = teamOptions(teams, all, filters.teams);
  const filterProps = { basePath, filters, teams: options, counts: periodCounts(all, teams, filters) };
  const calledOff = filters.when === "weekend" ? calledOffSummary(matches) : null;
  const filtered = filters.side !== "all" || filters.teams.length > 0;

  // Sélecteur de journée (mode « Journée ») : la journée affichée + toutes
  // celles de la saison qui ont des matchs (après filtres équipe/lieu).
  const currentSaturday = defaultWeekend();
  const selectedSaturday = filters.weekend ?? currentSaturday;
  let journees = weekendOptions(all, teams, filters);
  if (!journees.some((o) => o.saturday === selectedSaturday)) {
    journees = [...journees, { saturday: selectedSaturday, label: formatWeekendLabel(selectedSaturday), count: 0 }].sort((a, b) => a.saturday.localeCompare(b.saturday));
  }
  const journeeHref = (saturday: string) => href({ when: "weekend", weekend: saturday === currentSaturday ? null : saturday });
  const journeeOptions: JourneeOption[] = journees.map((o) => ({ ...o, href: journeeHref(o.saturday), active: o.saturday === selectedSaturday, isCurrent: o.saturday === currentSaturday }));
  const selectedIndex = journees.findIndex((o) => o.saturday === selectedSaturday);
  const prevJournee = journees.slice(0, selectedIndex).reverse().find((o) => o.count > 0) ?? null;
  const nextJournee = journees.slice(selectedIndex + 1).find((o) => o.count > 0) ?? null;

  const periodLabel = WHEN_OPTIONS.find((o) => o.value === filters.when)?.label.toLowerCase() ?? "";

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center">
          <SegmentedControl items={WHEN_OPTIONS.map((o) => ({ label: o.label, href: href({ when: o.value }), active: filters.when === o.value }))} label="Période" className="w-full md:w-[20rem]" />
          {publicClubSlug ? <PublicMatchFilterPanel clubSlug={publicClubSlug} {...filterProps} /> : <MatchFilterPanel {...filterProps} />}
          {filters.when === "weekend" ? (
            <JourneePicker
              className="mt-3 md:ml-auto md:mt-0"
              options={journeeOptions}
              prevHref={prevJournee ? journeeHref(prevJournee.saturday) : null}
              nextHref={nextJournee ? journeeHref(nextJournee.saturday) : null}
              currentHref={selectedSaturday !== currentSaturday ? journeeHref(currentSaturday) : null}
            />
          ) : null}
        </div>
        {filters.when !== "weekend" ? (
          <p className="px-1 text-[15px] text-muted" aria-live="polite">
            <span className="type-numeric font-semibold text-foreground">{matches.length}</span> match{matches.length > 1 ? "s" : ""} · {periodLabel}
          </p>
        ) : null}
        {calledOff ? <p className="px-1 text-center text-[15px] font-medium text-warning md:text-left">{calledOff} cette journée</p> : null}
      </div>

      {matches.length === 0 ? (
        <EmptyState
          icon={<CalendarSearch />}
          title={filters.when === "weekend" ? "Aucun match cette journée" : "Aucun match ne correspond"}
          description="Une période plus large, ou un filtre en moins, montrera d'autres rencontres de la saison"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {filtered ? (
                <ButtonLink href={href({ side: "all", teams: [] })} variant="secondary" scroll={false}>
                  Tout afficher
                </ButtonLink>
              ) : null}
              {filters.when === "weekend" && nextJournee ? (
                <ButtonLink href={journeeHref(nextJournee.saturday)} variant="secondary" scroll={false}>
                  Voir la journée suivante
                </ButtonLink>
              ) : null}
            </div>
          }
        />
      ) : (
        <div className="flex flex-col gap-12">
          {groupMatchesByWeekend(matches).map((group) => (
            <WeekendSection key={group.saturday} group={group} basePath={basePath} club={club} showHeader={filters.when !== "weekend"} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Une journée (week-end) : en-tête daté, puis matchs à domicile par salle
 * ("Pour les matchs à domicile, faut faire 2 colonnes car là il y a 2
 * gymnases pour le club de sète" — demande du club, 2026-09-28, voir
 * HomeMatchesAgenda) et matchs à l'extérieur.
 */
function WeekendSection({ group, basePath, club, showHeader }: { group: WeekendGroup; basePath: string; club: MatchCardClub; showHeader: boolean }) {
  const homeMatches = group.matches.filter((m) => m.isHome === true);
  const otherMatches = group.matches.filter((m) => m.isHome !== true);
  const titleId = `journee-${group.saturday}`;

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-6">
      {showHeader ? (
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 id={titleId} className="type-section flex items-center gap-2 text-foreground">
          <span className="first-letter:uppercase">{group.label}</span>
        </h2>
        <span className="type-numeric shrink-0 text-sm font-normal text-muted">
          {group.matches.length} match{group.matches.length > 1 ? "s" : ""}
          {homeMatches.length > 0 ? ` · ${homeMatches.length} à domicile` : ""}
        </span>
      </div>
      ) : (
        <h2 id={titleId} className="sr-only">{group.label}</h2>
      )}

      {homeMatches.length > 0 ? (
        <div className="stagger flex flex-col gap-3">
          <h3 className="type-section flex items-baseline gap-2 px-1 text-foreground">
            À domicile <span className="type-numeric text-[15px] font-normal text-muted">{homeMatches.length}</span>
          </h3>
          <HomeMatchesAgenda matches={homeMatches} basePath={basePath} club={club} />
        </div>
      ) : null}

      {otherMatches.length > 0 ? (
        <div className="stagger flex flex-col gap-3">
          <h3 className="type-section flex items-baseline gap-2 px-1 text-foreground">
            À l&apos;extérieur <span className="type-numeric text-[15px] font-normal text-muted">{otherMatches.length}</span>
          </h3>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <AgendaColumn label="Sur la route" icon={<Route strokeWidth={1.5} />} matches={otherMatches} basePath={basePath} club={club} showVenue />
          </div>
        </div>
      ) : null}
    </section>
  );
}
