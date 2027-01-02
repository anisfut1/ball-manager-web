"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { SectionHeader } from "@/components/ui/PageHeader";
import { clubSideLabel, matchOutcome, outcomeWord } from "@/features/matches/match-display";
import { OutcomeBox } from "@/features/matches/MatchCard";
import { BestWin } from "@/features/results/SeasonBoard";
import { clubStandingRow, groupKey, ordinal } from "@/features/results/result-groups";
import { playedResults, seasonRecord, type SeasonRecord } from "@/features/results/season-record";
import type { MatchListItemDto } from "@/lib/api/matches";
import { listPublicMatches, listPublicStandings } from "@/lib/api/publicMatches";
import { currentSeasonStart } from "@/lib/season";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";

/** Derniers résultats montrés en cases, comme sur la page Résultats. */
const FORM_LIMIT = 24;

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
      <RecordBoard team={team.name} record={results.record} base={base} />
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

function resultLabel(m: MatchListItemDto): string {
  const outcome = matchOutcome(m);
  return `${outcome === "win" ? "Victoire" : outcome === "loss" ? "Défaite" : "Match nul"} ${m.scoreHome} : ${m.scoreAway} ${against(m.isHome, m.opponentName)}`;
}

/** Bilan de la saison de l'équipe : victoires et défaites en grand, derniers résultats, part des victoires, plus large victoire. */
function RecordBoard({ team, record, base }: { team: string; record: SeasonRecord; base: string }) {
  return (
    <section aria-labelledby="records-title" className="flex flex-col gap-3">
      <SectionHeader id="records-title" title="Bilan de la saison" />
      <div className="surface-card @container px-4 sm:px-5">
        <div className="flex flex-col gap-3 py-4 @2xl:flex-row @2xl:flex-wrap @2xl:items-center @2xl:gap-x-8">
          <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <Tally count={record.won} word="victoire" strong />
            <Tally count={record.lost} word="défaite" />
            {record.draw ? <Tally count={record.draw} word="nul" /> : null}
          </p>
          <div className="flex min-w-0 items-center justify-between gap-3">
            {/* Du plus récent (à droite, visible d'abord) au plus ancien : la suite se fait glisser. */}
            <ul aria-label={`Derniers résultats ${team}`} className="scrollbar-none flex w-fit min-w-0 flex-row-reverse gap-1 overflow-x-auto py-0.5">
              {record.results.slice(0, FORM_LIMIT).map((m) => (
                <li key={m.id} className="shrink-0">
                  <Link href={`${base}/matchs/${m.id}`} aria-label={resultLabel(m)} title={resultLabel(m)} className="block rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground">
                    <OutcomeBox outcome={matchOutcome(m) ?? "draw"} />
                  </Link>
                </li>
              ))}
            </ul>
            <span className="shrink-0 text-sm text-muted">
              <span className="type-numeric text-foreground">{record.pct} %</span> de victoires
            </span>
          </div>
          {record.best ? <BestWin best={record.best} matchBasePath={`${base}/matchs`} className="@2xl:ml-auto" /> : null}
        </div>
      </div>
    </section>
  );
}

function Tally({ count, word, strong = false }: { count: number; word: string; strong?: boolean }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className={cn("type-numeric text-[34px] leading-none", strong ? "text-foreground" : "text-subtle")}>{count}</span>{" "}
      <span className="text-sm text-muted">
        {word}
        {count > 1 ? "s" : ""}
      </span>
    </span>
  );
}
