"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { clubSideLabel, matchOutcome, outcomeWord } from "@/features/matches/match-display";
import { RecordsBoard } from "@/features/public-home/TeamRecords";
import { clubStandingRow, groupKey, ordinal } from "@/features/results/result-groups";
import { playedResults, seasonRecord, type SeasonRecord } from "@/features/results/season-record";
import { listPublicMatches, listPublicStandings } from "@/lib/api/publicMatches";
import { currentSeasonStart } from "@/lib/season";
import { displayName } from "@/lib/ui/display-name";

interface Results {
  record: SeasonRecord;
  /** Rang dans la poule la plus récente, comme la page Résultats. */
  rank: { position: number; of: number } | null;
  /** Équipe à ouvrir dans Résultats (`?equipe=`). */
  key: string;
}

/**
 * Saison de l'équipe : bilan, dernier match, classement (plan 26). Données
 * déjà publiques. Bloc secondaire chargé à part : aucun match joué ou panne,
 * il n'apparaît pas.
 */
export function TeamResults({ clubSlug, clubName, team, base }: { clubSlug: string; clubName: string; team: { id: string; name: string }; base: string }) {
  const [results, setResults] = useState<Results | null>(null);

  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    Promise.all([
      listPublicMatches(clubSlug, { teamId: team.id, from: currentSeasonStart(now).toISOString(), to: now.toISOString() }),
      listPublicStandings(clubSlug).catch(() => []),
    ])
      .then(([matches, standings]) => {
        const record = seasonRecord(playedResults(matches, now));
        const last = record.results[0];
        if (cancelled || !last) return;
        const pool = standings.filter((p) => p.teamId === team.id).sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))[0];
        const position = pool ? clubStandingRow(pool)?.position : null;
        setResults({ record, rank: pool && position != null ? { position, of: pool.rows.length } : null, key: groupKey(clubSideLabel(last, clubName)) });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clubSlug, clubName, team.id]);

  if (!results) return null;
  const last = results.record.results[0]!;
  const away = last.isHome === false;
  // Le club qui reçoit est à gauche : dire l'issue, sinon « 35 : 41 » gagné à l'extérieur se lit comme une défaite.
  const score = `${outcomeWord(matchOutcome(last)) ?? "score"} ${last.scoreHome} : ${last.scoreAway}`;
  const link = "row-link flex min-h-12 items-center gap-3 py-3 text-[15px] font-medium text-foreground";
  const chevron = <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />;
  return (
    <div className="flex flex-col gap-3">
      <RecordsBoard rows={[{ team, record: results.record }]} base={base} />
      <div className="surface-card divide-y divide-border px-4 sm:px-5">
        <Link href={`${base}/matchs/${last.id}`} className={link}>
          <span className="text-reflow flex-1">
            Dernier match, {score} {away ? "à" : "contre"} {displayName(last.opponentName)}
          </span>
          {chevron}
        </Link>
        <Link href={`${base}/resultats?equipe=${results.key}`} className={link}>
          <span className="text-reflow flex-1">{results.rank ? `${ordinal(results.rank.position)} sur ${results.rank.of} de sa poule, classement et tous les résultats` : "Classement et tous les résultats"}</span>
          {chevron}
        </Link>
      </div>
    </div>
  );
}
