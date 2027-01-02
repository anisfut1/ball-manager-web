import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";
import { EmptyState } from "@/components/ui/States";
import { SectionHeader } from "@/components/ui/PageHeader";
import { TimelineRow } from "@/features/matches/HomeMatchesAgenda";
import { OutcomeBox, type MatchCardClub } from "@/features/matches/MatchCard";
import { MatchScore } from "@/features/matches/MatchScore";
import { matchOutcome } from "@/features/matches/match-display";
import type { MatchListItemDto } from "@/lib/api/matches";
import { ResultsFilter } from "./ResultsFilter";
import { StandingsTable } from "./StandingsTable";
import { BestWin, FormStrip, SeasonBoard } from "./SeasonBoard";
import { displayName } from "@/lib/ui/display-name";
import { CUPS_KEY, type CupGroup } from "./cup-groups";
import { ordinal, clubStandingRow, type ResultGroup } from "./result-groups";
import { recordLabel, seasonRecord } from "./season-record";

/**
 * Onglet « Résultats » de l'espace public (retour du club, 2026-10-01) :
 * résultats déjà connus par équipe/catégorie + classement FFBB. Rendu
 * serveur ; le filtre écrit dans l'adresse (`?equipe=`), donc partageable.
 */
export function ResultsView({ groups, cups, selectedKey, basePath, matchBasePath, club }: { groups: ResultGroup[]; cups: CupGroup[]; selectedKey: string | null; basePath: string; matchBasePath: string; club: MatchCardClub }) {
  if (groups.length === 0) {
    return <EmptyState icon={<Trophy />} title="Aucun résultat pour l'instant" description="Les scores et classements apparaissent ici dès qu'ils sont publiés par la FFBB" />;
  }

  const showCups = selectedKey === CUPS_KEY && cups.length > 0;
  const selected = selectedKey ? (groups.find((g) => g.key === selectedKey) ?? null) : null;

  return (
    <div className="flex flex-col gap-7">
      <ResultsFilter basePath={basePath} teams={groups.map((g) => ({ id: g.key, label: g.label }))} selected={showCups ? CUPS_KEY : (selected?.key ?? null)} cups={cups.length > 0 ? { key: CUPS_KEY } : null} />

      {showCups ? (
        <Cups cups={cups} matchBasePath={matchBasePath} club={club} />
      ) : selected ? (
        <GroupDetail group={selected} matchBasePath={matchBasePath} club={club} />
      ) : (
        <>
          <SeasonBoard groups={groups} matchBasePath={matchBasePath} />
          <Overview groups={groups} basePath={basePath} />
        </>
      )}
    </div>
  );
}

function Cups({ cups, matchBasePath, club }: { cups: CupGroup[]; matchBasePath: string; club: MatchCardClub }) {
  return (
    <div className="flex flex-col gap-8">
      {cups.map((cup) => (
        <section key={cup.key} aria-label={cup.name} className="flex flex-col gap-4">
          <SectionHeader title={cup.name} description={cup.lastRound ? `Dernier tour joué : ${cup.lastRound.toLowerCase()}` : undefined} />
          <ResultList matches={cup.results} matchBasePath={matchBasePath} club={club} />
        </section>
      ))}
    </div>
  );
}

function Overview({ groups, basePath }: { groups: ResultGroup[]; basePath: string }) {
  return (
    <div className="surface-card overflow-hidden">
      <div aria-hidden className="hidden grid-cols-[minmax(0,1.4fr)_80px_120px_48px_minmax(0,1.6fr)_16px] items-center gap-4 border-b border-border px-5 py-2.5 text-xs text-muted lg:grid">
        <span>Équipe</span>
        <span className="text-right">Rang</span>
        <span>Forme</span>
        <span className="text-right">Pts</span>
        <span>Dernier match</span>
        <span />
      </div>
      <ul className="stagger divide-y divide-border">
        {groups.map((group) => {
          const pool = group.standings[0] ?? null;
          const ours = pool ? clubStandingRow(pool) : null;
          const last = group.results[0] ?? null;
          const outcome = last ? matchOutcome(last) : null;
          return (
            <li key={group.key}>
              <Link
                href={`${basePath}?equipe=${group.key}`}
                scroll={false}
                className="row-link group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover sm:px-5 lg:grid-cols-[minmax(0,1.4fr)_80px_120px_48px_minmax(0,1.6fr)_16px]"
              >
                <span className="text-reflow">
                  <span className="block text-[15px] font-semibold text-foreground">{group.label}</span>
                  {group.competitionName ? <span className="block truncate text-[13px] text-muted">{group.competitionName}</span> : null}
                </span>
                <span className="type-numeric text-right text-2xl leading-none text-foreground">
                  {ours?.position != null ? (
                    <>
                      {ordinal(ours.position)}
                      {pool ? <span className="text-[13px] text-muted"> / {pool.rows.length}</span> : null}
                    </>
                  ) : (
                    <span className="text-muted">–</span>
                  )}
                </span>
                <span className="hidden lg:block">
                  <FormStrip results={group.results} size="sm" />
                </span>
                <span className="type-numeric hidden text-right text-sm text-muted lg:block">{ours?.points ?? "–"}</span>
                <span className="col-span-2 flex min-w-0 items-center gap-2.5 text-[13px] lg:col-span-1">
                  {last ? (
                    <>
                      <OutcomeBox outcome={outcome ?? "draw"} />
                      <span className="min-w-0 flex-1 truncate text-muted">
                        {last.isHome === false ? "à" : "contre"} {displayName(last.opponentName) || "adversaire inconnu"}
                      </span>
                      <MatchScore home={last.scoreHome} away={last.scoreAway} className="shrink-0 text-[15px]" />
                    </>
                  ) : (
                    <span className="text-muted">Pas encore de résultat</span>
                  )}
                </span>
                <ChevronRight aria-hidden strokeWidth={1.5} className="row-chevron hidden size-4 text-subtle lg:block" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Une seule colonne (plan 38) : le rang, le classement, puis tous les résultats. */
function GroupDetail({ group, matchBasePath, club }: { group: ResultGroup; matchBasePath: string; club: MatchCardClub }) {
  const pool = group.standings[0] ?? null;
  const position = pool ? clubStandingRow(pool)?.position : null;
  const { pct, best } = seasonRecord(group.results);
  return (
    <div className="flex flex-col gap-9">
      {group.results.length > 0 || position != null ? (
        <section aria-label={`Saison ${group.label}`} className="surface-card flex flex-wrap items-end justify-between gap-x-8 gap-y-4 p-5 sm:p-6">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-foreground">{group.label}</h2>
            {position != null && pool ? (
              <p className="mt-1.5 flex items-baseline gap-2">
                <span className="type-numeric text-5xl leading-none text-foreground">{ordinal(position)}</span>
                <span className="text-[15px] text-muted">sur {pool.rows.length}</span>
              </p>
            ) : null}
            {group.competitionName ? <p className="text-reflow mt-1.5 text-sm text-muted">{group.competitionName}</p> : null}
          </div>
          {group.results.length > 0 ? (
            <div className="flex flex-col gap-2">
              <p className="text-[15px] font-semibold text-foreground">{recordLabel(group.record)}</p>
              <FormStrip results={group.results} />
              <p className="text-sm text-muted">
                <span className="type-numeric text-foreground">{pct} %</span> de victoires
              </p>
              {best ? <BestWin best={best} matchBasePath={matchBasePath} /> : null}
            </div>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="classement-title" className="flex flex-col gap-3">
        <SectionHeader id="classement-title" title="Classement" />
        {group.standings.length === 0 ? (
          <EmptyState compact title="Classement pas encore disponible" description="Il apparaîtra ici à la prochaine mise à jour de la FFBB" />
        ) : (
          group.standings.map((p) => <StandingsTable key={p.poolId} pool={p} clubLogoUrl={club.logoUrl} />)
        )}
      </section>

      <section aria-labelledby="resultats-title" className="flex flex-col gap-3">
        <SectionHeader id="resultats-title" title="Derniers résultats" />
        {group.results.length === 0 ? (
          <EmptyState compact icon={<Trophy />} title="Pas encore de résultat" description="Les scores apparaissent dès qu'ils sont publiés par la FFBB" />
        ) : (
          <ResultList matches={group.results} matchBasePath={matchBasePath} club={club} />
        )}
      </section>
    </div>
  );
}

/** Une ligne par match, comme sur la page Matchs ; la date à la place de l'heure. */
function ResultList({ matches, matchBasePath, club }: { matches: MatchListItemDto[]; matchBasePath: string; club: MatchCardClub }) {
  return (
    <ul className="surface-card @container divide-y divide-border overflow-hidden">
      {matches.map((match) => (
        <li key={match.id}>
          <TimelineRow match={match} href={`${matchBasePath}/${match.id}`} club={club} lead="date" showVenue details />
        </li>
      ))}
    </ul>
  );
}
