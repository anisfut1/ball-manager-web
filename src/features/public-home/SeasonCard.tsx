"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";
import { clubSideLabel } from "@/features/matches/match-display";
import { groupKey } from "@/features/results/result-groups";
import { FormStrip } from "@/features/results/SeasonBoard";
import { playedResults, recordLabel, seasonRecord, type SeasonRecord } from "@/features/results/season-record";
import { clubRank, standingOf } from "@/features/tables/standing";
import { listPublicMatches } from "@/lib/api/publicMatches";
import { getMemberTableLeaderboard, type TableLeaderboardDto } from "@/lib/api/publicTables";
import { currentSeasonStart } from "@/lib/season";
import { shortTeam } from "@/lib/ui/display-name";

/** `undefined` : en cours ; `null` : en panne, pas de ligne. */
type Loaded<T> = T | null | undefined;

/**
 * La saison en une carte (plan 42) : une ligne par équipe de la personne, qui
 * ouvre ses résultats, puis ses tables de marque. Bloc secondaire : il se
 * charge à part ; une équipe sans match joué, ou une panne, n'a pas de ligne.
 */
export function SeasonCard({ clubSlug, clubName, token, licencieId, teams, base }: { clubSlug: string; clubName: string; token: string; licencieId: string; teams: { id: string; name: string }[]; base: string }) {
  const [records, setRecords] = useState<Record<string, Loaded<SeasonRecord>>>({});
  const [board, setBoard] = useState<Loaded<TableLeaderboardDto>>();
  const ids = teams.map((t) => t.id).join(",");

  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    for (const teamId of ids ? ids.split(",") : []) {
      const keep = (record: SeasonRecord | null) => !cancelled && setRecords((r) => ({ ...r, [teamId]: record }));
      listPublicMatches(clubSlug, { teamId, from: currentSeasonStart(now).toISOString(), to: now.toISOString() })
        .then((matches) => keep(seasonRecord(playedResults(matches, now))))
        .catch(() => keep(null));
    }
    return () => {
      cancelled = true;
    };
  }, [clubSlug, ids]);

  useEffect(() => {
    let cancelled = false;
    getMemberTableLeaderboard(clubSlug, token)
      .then((result) => !cancelled && setBoard(result))
      .catch(() => !cancelled && setBoard(null));
    return () => {
      cancelled = true;
    };
  }, [clubSlug, token]);

  const rows = teams.flatMap((team) => {
    const record = records[team.id];
    if (record === undefined) return [<RowSkeleton key={team.id} />];
    const last = record?.results[0];
    return record && last ? [<Row key={team.id} href={`${base}/resultats?equipe=${groupKey(clubSideLabel(last, clubName))}`} title={shortTeam(team.name)} detail={recordLabel(record)} form={record} />] : [];
  });
  if (board === undefined) rows.push(<RowSkeleton key="tables" />);
  else if (board) {
    const mine = standingOf(board, licencieId);
    rows.push(<Row key="tables" href={`${base}/tables`} title="Tables de marque" detail={mine ? `${mine.done} tenue${mine.done > 1 ? "s" : ""}, ${clubRank(mine.rank)}` : "Aucune tenue cette saison"} />);
  }
  if (rows.length === 0) return null;
  return (
    <section aria-label="La saison">
      <ul className="surface-card divide-y divide-border px-4 sm:px-5">{rows}</ul>
    </section>
  );
}

function Row({ href, title, detail, form }: { href: string; title: string; detail: string; form?: SeasonRecord }) {
  return (
    <li>
      <Link href={href} data-press className="row-link flex min-h-16 items-center gap-3 py-3">
        <span className="min-w-0 flex-1">
          <span className="text-reflow block font-semibold text-foreground">{title}</span>
          <span className="text-reflow block text-sm text-muted">{detail}</span>
        </span>
        {form ? <FormStrip results={form.results} size="sm" /> : null}
        <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
      </Link>
    </li>
  );
}

function RowSkeleton() {
  return (
    <li className="flex min-h-16 flex-col justify-center gap-2 py-3">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="h-3 w-40" />
    </li>
  );
}
