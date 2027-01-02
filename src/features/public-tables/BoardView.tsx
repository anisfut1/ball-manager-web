"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { listPublicTableAssignments, type PublicTableAssignmentsForMatchDto } from "@/lib/api/publicTables";
import { ApiError } from "@/lib/api/client";
import { currentOrNextWeekendSaturday, weeksRangeFromSaturday } from "@/lib/timezone";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState } from "@/components/ui/States";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { NextTable } from "./NextTable";
import { PublicMatchPosts, type TablePerson } from "./PublicMatchPosts";
import { useLeaderboard } from "./use-leaderboard";
import { PodiumCard } from "@/features/tables/PodiumCard";
import { AccessLink, TablesLayout } from "@/features/tables/TablesLayout";
import { TableMatchPosts } from "@/features/tables/TableMatchPosts";
import { TablesWeeks } from "@/features/tables/TablesWeeks";
import { WEEKS_SHOWN, weekFromParam, windowStart } from "@/features/tables/table-weeks";
import { publicTablesClient } from "@/features/tables/tables-client";

/**
 * Tables de marque de l'espace public : mêmes semaines que l'espace club
 * (`TablesWeeks`), lues et écrites avec le lien personnel ou le compte, jamais
 * une session de l'espace club.
 */
export function BoardView({
  clubSlug,
  clubTimezone,
  token,
  me,
  family = [],
  canManage,
  totals = false,
  accessHref = null,
  onTokenRefused,
  onSignOut,
  focusMatchId = null,
}: {
  clubSlug: string;
  clubTimezone: string;
  token: string;
  me: { id: string; firstName: string; lastName: string };
  /** Les autres personnes du compte : on peut les inscrire d'ici. */
  family?: TablePerson[];
  /** Coach ou admin du club : mêmes cartes que l'admin (désigner, modifier, retirer, « pas besoin d'arbitre »). */
  canManage: boolean;
  /** Administrateur ou coordinateur : les totaux du club sous le podium, à la place de son rang. */
  totals?: boolean;
  /** « Accès », pour un administrateur dont l'espace club est ouvert. */
  accessHref?: string | null;
  /** Jeton refusé par l'API : oublie la personne, sans fermer l'espace club. */
  onTokenRefused: () => void;
  onSignOut: () => void;
  /** Match à ouvrir (lien d'une notification). */
  focusMatchId?: string | null;
}) {
  const client = useMemo(() => publicTablesClient(clubSlug, token), [clubSlug, token]);
  const [now] = useState(() => new Date());
  const currentSaturday = currentOrNextWeekendSaturday(clubTimezone, now);
  const start = windowStart(weekFromParam(useSearchParams().get("weekend"), clubTimezone), currentSaturday);
  /** Matchs lus, et la période à laquelle ils appartiennent : ceux d'une autre période ne disent rien de celle-ci. */
  const [read, setRead] = useState<{ start: string; matches: PublicTableAssignmentsForMatchDto[] } | null>(null);
  const matches = read?.start === start ? read.matches : null;
  const latest = useRef(0);
  const board = useLeaderboard(clubSlug, token);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const refresh = useCallback(() => {
    // Deux changements rapprochés : seule la dernière demande a le droit de répondre.
    const request = ++latest.current;
    const { from, to } = weeksRangeFromSaturday(start, WEEKS_SHOWN, clubTimezone);
    listPublicTableAssignments(clubSlug, token, { from, to, calledOff: true })
      .then((result) => {
        if (request !== latest.current) return;
        setRead({ start, matches: result.matches });
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.isUnauthorized) {
          onTokenRefused();
          return;
        }
        if (request !== latest.current) return;
        setError(err instanceof ApiError ? err.message : "À réessayer dans un instant.");
      });
  }, [clubSlug, clubTimezone, start, token, onTokenRefused]);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `refresh` change avec `start`, on ne veut relancer QUE sur ces dépendances explicites.
  }, [clubSlug, token, start]);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timeout);
  }, [toast]);

  function handleChanged(message: string) {
    setToast(message);
    refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Tables de marque" />
      {toast ? <Toast message={toast} /> : null}
      <TablesLayout
        side={
          <>
            <PodiumCard board={board} href={`/public/${clubSlug}/tables/classement`} me={me} totals={totals} />
            {matches && start === currentSaturday ? <NextTable matches={matches} meId={me.id} timezone={clubTimezone} now={now} matchHref={(id) => `/public/${clubSlug}/matchs/${id}`} /> : null}
          </>
        }
        foot={
          <>
            {accessHref ? <AccessLink href={accessHref} /> : null}
            <p className="text-reflow flex flex-wrap items-center gap-x-2 px-1 text-sm text-muted">
              Affiché pour {me.firstName} {me.lastName}
              <Button variant="ghost" onClick={onSignOut} className="-ml-2 px-3">
                Ce n&apos;est pas moi
              </Button>
            </p>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          {error ? <ErrorState title="Tables indisponibles" description={error} action={<Button onClick={refresh}>Réessayer</Button>} /> : null}
          {matches === null ? (
            error ? null : <ListSkeleton rows={3} part />
          ) : (
            <TablesWeeks
              matches={matches}
              timezone={clubTimezone}
              currentSaturday={currentSaturday}
              canManage={canManage}
              meId={me.id}
              focusMatchId={focusMatchId}
              renderPosts={(match) =>
                canManage ? (
                  <TableMatchPosts client={client} match={match} meId={me.id} onChanged={handleChanged} onStale={refresh} />
                ) : (
                  <PublicMatchPosts clubSlug={clubSlug} people={[{ id: me.id, firstName: me.firstName, token }, ...family]} timezone={clubTimezone} match={match} matches={matches} onChanged={handleChanged} onStale={refresh} />
                )
              }
            />
          )}
        </div>
      </TablesLayout>
    </div>
  );
}
