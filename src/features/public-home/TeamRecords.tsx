"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@/components/ui/cn";
import { SectionHeader } from "@/components/ui/PageHeader";
import { OutcomeBox } from "@/features/matches/MatchCard";
import { matchOutcome } from "@/features/matches/match-display";
import { playedResults, seasonRecord, type SeasonRecord } from "@/features/results/season-record";
import type { MatchListItemDto } from "@/lib/api/matches";
import { listPublicMatches } from "@/lib/api/publicMatches";
import { currentSeasonStart } from "@/lib/season";
import { against } from "@/lib/ui/against";

/** Derniers résultats montrés en cases, comme sur la page Résultats. */
const FORM_LIMIT = 24;

interface Team {
  id: string;
  name: string;
}

function resultLabel(m: MatchListItemDto): string {
  const outcome = matchOutcome(m);
  return `${outcome === "win" ? "Victoire" : outcome === "loss" ? "Défaite" : "Match nul"} ${m.scoreHome} : ${m.scoreAway} ${against(m.isHome, m.opponentName)}`;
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
  return <RecordsBoard rows={rows} base={base} named={teams.length > 1} />;
}

/** Tableau du bilan, aussi sur la page Équipe (`TeamResults`). */
export function RecordsBoard({ rows, base, named = false }: { rows: { team: Team; record: SeasonRecord }[]; base: string; /** Plusieurs équipes suivies : dire laquelle, même si une seule a déjà joué. */ named?: boolean }) {
  return (
    <section aria-labelledby="records-title" className="flex flex-col gap-3">
      <SectionHeader id="records-title" title="Bilan de la saison" />
      <ul className="surface-card @container px-4 sm:px-5">
        {rows.map(({ team, record }) => (
          <li key={team.id} className="flex flex-col gap-3 border-t border-border py-4 first:border-t-0 @2xl:flex-row @2xl:flex-wrap @2xl:items-center @2xl:gap-x-8">
            <div className="flex flex-col gap-1.5">
              {/* Une seule équipe : son nom est déjà en haut de la page, il reste lu à voix haute. */}
              <h3 className={named ? "text-[15px] font-semibold text-foreground" : "sr-only"}>{team.name}</h3>
              <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
                <Tally count={record.won} word="victoire" strong />
                <Tally count={record.lost} word="défaite" />
                {record.draw ? <Tally count={record.draw} word="nul" /> : null}
              </p>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-3">
              {/* Du plus récent (à droite, visible d'abord) au plus ancien : la suite se fait glisser. */}
              <ul aria-label={`Derniers résultats ${team.name}`} className="scrollbar-none flex w-fit min-w-0 flex-row-reverse gap-1 overflow-x-auto py-0.5">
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
            {record.best ? (
              <Link href={`${base}/matchs/${record.best.match.id}`} className="text-reflow w-fit text-[13px] text-muted transition-colors hover:text-foreground @2xl:ml-auto">
                Plus large victoire <span className="type-numeric text-foreground">+{record.best.gap}</span> {against(record.best.match.isHome, record.best.match.opponentName)}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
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
