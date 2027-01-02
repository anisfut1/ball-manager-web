"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PhotoWithFallback } from "@/components/ui/PhotoWithFallback";
import { Skeleton } from "@/components/ui/Skeleton";
import type { TableLeaderboardDto } from "@/lib/api/publicTables";
import { monogram } from "@/lib/ui/accent";
import { Podium } from "./Podium";
import { clubRank, podiumGap, standingOf } from "./standing";

const tables = (n: number) => `${n} table${n > 1 ? "s" : ""}`;

/**
 * Le podium de la saison, en tête de la page Tables (plan 42) : les trois premiers, puis la personne et son écart, ou les
 * totaux du club pour qui le gère. `board` : `undefined` en cours, `null` en panne ; la page entière reste à un toucher.
 */
export function PodiumCard({ board, href, me = null, totals = false }: { board: TableLeaderboardDto | null | undefined; /** « Classement ». */ href: string; me?: { id: string; firstName: string; lastName: string } | null; /** Gestion : total de la saison, à la place du rang. */ totals?: boolean }) {
  const mine = board && me ? standingOf(board, me.id) : null;
  const people = board?.entries.length ?? 0;
  const name = me ? `${me.firstName} ${me.lastName}` : "";
  const [lead, detail] = !board || people === 0 ? [null, null] : totals ? [`${tables(board.totalDone)} tenue${board.totalDone > 1 ? "s" : ""} cette saison`, `Par ${people} personne${people > 1 ? "s" : ""} du club`] : me ? [mine ? `${tables(mine.done)}, ${clubRank(mine.rank)}` : "Aucune table tenue cette saison", podiumGap(board, me.id)] : [null, null];
  return (
    <section aria-labelledby="podium-title" className="surface-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 pt-1.5 sm:px-5">
        <h2 id="podium-title" className="text-reflow text-base font-semibold tracking-[-0.02em] text-foreground">
          Le podium de la saison
        </h2>
        <Link href={href} className="row-link inline-flex min-h-11 shrink-0 items-center gap-1 text-sm text-muted hover:text-foreground">
          Classement
          <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4" />
        </Link>
      </div>
      {board === undefined ? (
        <div className="px-4 pb-4 sm:px-5">
          <Skeleton className="h-56 w-full rounded-[var(--radius-md)]" />
        </div>
      ) : people === 0 ? (
        <p className="px-4 pb-4 text-muted sm:px-5">{board ? "Aucune table tenue cette saison" : "Podium indisponible pour l'instant"}</p>
      ) : (
        <Podium compact entries={board!.entries.slice(0, 3)} />
      )}
      {lead ? (
        <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
          {me ? (
            <PhotoWithFallback
              src={mine?.licencie.photoUrl}
              alt=""
              className="size-9 shrink-0 rounded-full object-cover"
              fallback={
                <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground text-[13px] font-semibold text-surface-raised">
                  {monogram(name)}
                </span>
              }
            />
          ) : null}
          <p className="text-reflow min-w-0 flex-1">
            <span className="block font-semibold text-foreground">{lead}</span>
            {detail ? <span className="block text-sm text-muted">{detail}</span> : null}
          </p>
        </div>
      ) : null}
    </section>
  );
}
