"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { OutcomeBox } from "@/features/matches/MatchCard";
import { matchOutcome } from "@/features/matches/match-display";
import { playedResults, seasonRecord, type SeasonRecord } from "@/features/results/season-record";
import type { MatchListItemDto } from "@/lib/api/matches";
import { listPublicMatches } from "@/lib/api/publicMatches";
import { currentSeasonStart } from "@/lib/season";
import { displayName } from "@/lib/ui/display-name";

/** Derniers résultats montrés en cases, comme sur la page Résultats. */
const FORM_LIMIT = 24;

interface Team {
  id: string;
  name: string;
}

function resultLabel(m: MatchListItemDto): string {
  const outcome = matchOutcome(m);
  return `${outcome === "win" ? "Victoire" : outcome === "loss" ? "Défaite" : "Match nul"} ${m.scoreHome} : ${m.scoreAway} contre ${displayName(m.opponentName)}`;
}

/**
 * Bilan de la saison, une ligne par équipe de la personne (plan 21) : jamais
 * celui de tout le club. Bloc secondaire : il se charge à part, et une équipe
 * sans match joué ou en panne n'a simplement pas de ligne.
 */
export function TeamRecords({ clubSlug, teams, base }: { clubSlug: string; teams: Team[]; base: string }) {
  const [records, setRecords] = useState<Record<string, SeasonRecord>>({});
  const ids = teams.map((t) => t.id).join(",");

  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    for (const teamId of ids ? ids.split(",") : []) {
      listPublicMatches(clubSlug, { teamId, from: currentSeasonStart(now).toISOString(), to: now.toISOString() })
        .then((matches) => !cancelled && setRecords((r) => ({ ...r, [teamId]: seasonRecord(playedResults(matches, now)) })))
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [clubSlug, ids]);

  const rows = teams.flatMap((team) => {
    const record = records[team.id];
    return record && record.played > 0 ? [{ team, record }] : [];
  });
  if (rows.length === 0) return null;
  return <RecordsBoard rows={rows} base={base} />;
}

/** Tableau du bilan, aussi sur la page Équipe (`TeamResults`). */
export function RecordsBoard({ rows, base }: { rows: { team: Team; record: SeasonRecord }[]; base: string }) {
  return (
    <section aria-labelledby="records-title" className="board px-4 py-3.5 sm:px-6">
      <h2 id="records-title" className="board-muted text-[13px]">
        Bilan de la saison
      </h2>
      <ul className="divide-y divide-border">
        {rows.map(({ team, record }) => (
          <li key={team.id} className="flex flex-col gap-2 py-2.5 last:pb-0 lg:flex-row lg:items-center lg:gap-6">
            <p className="flex items-baseline justify-between gap-4 lg:shrink-0 lg:justify-start">
              <span className="min-w-0 truncate text-[15px] font-medium text-foreground lg:w-32">{team.name}</span>
              <span className="type-numeric flex shrink-0 items-baseline gap-1.5 text-foreground">
                <span className="text-2xl leading-none">{record.won}</span>
                <abbr title="victoires" className="board-muted text-sm no-underline">
                  V
                </abbr>
                <span className="board-muted ml-1 text-2xl leading-none">{record.lost}</span>
                <abbr title="défaites" className="board-muted text-sm no-underline">
                  D
                </abbr>
                {record.draw ? (
                  <>
                    <span className="board-muted ml-1 text-2xl leading-none">{record.draw}</span>
                    <abbr title="matchs nuls" className="board-muted text-sm no-underline">
                      N
                    </abbr>
                  </>
                ) : null}
                <span className="ml-2 text-sm">
                  {record.pct} % <span className="board-muted">de victoires</span>
                </span>
              </span>
            </p>
            {/* Du plus récent (à droite, visible d'abord) au plus ancien : la suite se fait glisser sur téléphone. */}
            <ul aria-label={`Derniers résultats ${team.name}`} className="scrollbar-none flex w-fit max-w-full min-w-0 flex-row-reverse gap-1 overflow-x-auto">
              {record.results.slice(0, FORM_LIMIT).map((m) => (
                <li key={m.id} className="shrink-0">
                  <Link href={`${base}/matchs/${m.id}`} aria-label={resultLabel(m)} title={resultLabel(m)} className="block rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground">
                    <OutcomeBox outcome={matchOutcome(m) ?? "draw"} />
                  </Link>
                </li>
              ))}
            </ul>
            {record.best ? (
              <Link href={`${base}/matchs/${record.best.match.id}`} className="board-muted w-fit max-w-full truncate text-[13px] transition-colors hover:text-foreground lg:ml-auto">
                Plus large victoire <span className="type-numeric text-foreground">+{record.best.gap}</span> contre {displayName(record.best.match.opponentName)}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
