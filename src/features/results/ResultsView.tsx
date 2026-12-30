import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";
import { EmptyState } from "@/components/ui/States";
import { SectionHeader } from "@/components/ui/PageHeader";
import { cn } from "@/components/ui/cn";
import { MatchCard, OutcomeBox, type MatchCardClub } from "@/features/matches/MatchCard";
import { matchOutcome } from "@/features/matches/match-display";
import { StandingsTable } from "./StandingsTable";
import { FormStrip, SeasonBoard } from "./SeasonBoard";
import { displayName } from "@/lib/ui/display-name";
import { CUPS_KEY, type CupGroup } from "./cup-groups";
import { ordinal, clubStandingRow, type ResultGroup } from "./result-groups";

function recordLabel(record: ResultGroup["record"]): string {
  const parts = [`${record.won} V`, `${record.lost} D`];
  if (record.draw > 0) parts.push(`${record.draw} N`);
  return parts.join(" · ");
}

/**
 * Onglet « Résultats » de l'espace public (retour du club, 2026-10-01) :
 * résultats déjà connus par équipe/catégorie + classement FFBB. Rendu
 * serveur, filtres par lien (`?equipe=`) — partageable, sans état client.
 */
export function ResultsView({ groups, cups, selectedKey, basePath, matchBasePath, club }: { groups: ResultGroup[]; cups: CupGroup[]; selectedKey: string | null; basePath: string; matchBasePath: string; club: MatchCardClub }) {
  if (groups.length === 0) {
    return <EmptyState icon={<Trophy />} title="Aucun résultat pour l'instant" description="Les scores et classements apparaissent ici dès qu'ils sont publiés par la FFBB" />;
  }

  const showCups = selectedKey === CUPS_KEY && cups.length > 0;
  const selected = selectedKey ? (groups.find((g) => g.key === selectedKey) ?? null) : null;

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Équipes" className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip href={basePath} active={selected === null && !showCups}>
          Toutes
        </Chip>
        {cups.length > 0 ? (
          <Chip href={`${basePath}?equipe=${CUPS_KEY}`} active={showCups}>
            Coupes
          </Chip>
        ) : null}
        {groups.map((group) => (
          <Chip key={group.key} href={`${basePath}?equipe=${group.key}`} active={selected?.key === group.key}>
            {group.label}
          </Chip>
        ))}
      </nav>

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
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {cup.results.map((match) => (
              <li key={match.id}>
                <MatchCard match={match} href={`${matchBasePath}/${match.id}`} club={club} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-[var(--radius-xs)] border px-3 text-[13px] transition-[background-color,border-color,color] duration-[var(--duration-base)]",
        active ? "border-foreground bg-foreground font-medium text-surface-raised" : "border-border-strong bg-surface-raised text-muted hover:text-foreground",
      )}
    >
      {children}
    </Link>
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
          const ourScore = last ? (last.isHome === false ? last.scoreAway : last.scoreHome) : null;
          const theirScore = last ? (last.isHome === false ? last.scoreHome : last.scoreAway) : null;
          return (
            <li key={group.key}>
              <Link
                href={`${basePath}?equipe=${group.key}`}
                scroll={false}
                className="row-link group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover sm:px-5 lg:grid-cols-[minmax(0,1.4fr)_80px_120px_48px_minmax(0,1.6fr)_16px]"
              >
                <span className="text-reflow">
                  <span className="block text-[15px] font-medium text-foreground">{group.label}</span>
                  {group.competitionName ? <span className="block truncate text-[13px] text-muted">{group.competitionName}</span> : null}
                </span>
                <span className="type-numeric text-right text-2xl leading-none text-foreground">
                  {ours?.position != null ? (
                    <>
                      {ordinal(ours.position)}
                      {pool ? <span className="text-[13px] text-muted"> / {pool.rows.length}</span> : null}
                    </>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </span>
                <span className="hidden lg:block">
                  <FormStrip results={group.results} size="sm" />
                </span>
                <span className="type-numeric hidden text-right text-sm text-muted lg:block">{ours?.points ?? "—"}</span>
                <span className="col-span-2 flex min-w-0 items-center gap-2.5 text-[13px] lg:col-span-1">
                  {last ? (
                    <>
                      <OutcomeBox outcome={outcome ?? "draw"} />
                      <span className="min-w-0 flex-1 truncate text-muted">
                        {last.isHome === false ? "à" : "contre"} {displayName(last.opponentName) || "adversaire inconnu"}
                      </span>
                      <span className="type-numeric shrink-0 text-[15px] text-foreground">
                        {ourScore}–{theirScore}
                      </span>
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

function GroupDetail({ group, matchBasePath, club }: { group: ResultGroup; matchBasePath: string; club: MatchCardClub }) {
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        {group.standings.length === 0 ? (
          <EmptyState compact title="Classement pas encore disponible" description="Il apparaîtra ici à la prochaine synchronisation FFBB" />
        ) : (
          group.standings.map((pool) => <StandingsTable key={pool.poolId} pool={pool} clubLogoUrl={club.logoUrl} />)
        )}
      </div>
      <div className="flex flex-col gap-4">
        <SectionHeader title="Derniers résultats" description={group.results.length > 0 ? recordLabel(group.record) : undefined} />
        {group.results.length === 0 ? (
          <EmptyState compact icon={<Trophy />} title="Pas encore de résultat" description="Les scores apparaissent dès qu'ils sont publiés par la FFBB" />
        ) : (
          <ul className="stagger flex flex-col gap-3">
            {group.results.map((match) => (
              <li key={match.id}>
                <MatchCard match={match} href={`${matchBasePath}/${match.id}`} club={club} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
