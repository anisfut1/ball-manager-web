"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { listPublicTableAssignments, type PublicTableAssignmentsForMatchDto } from "@/lib/api/publicTables";
import { ApiError } from "@/lib/api/client";
import { currentOrNextWeekendSaturday, weeksRangeFromSaturday } from "@/lib/timezone";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState } from "@/components/ui/States";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { LeaderboardLink } from "./LeaderboardLink";
import { MyTables } from "./MyTables";
import { PublicMatchPosts } from "./PublicMatchPosts";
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
  canManage,
  onTokenRefused,
  onSignOut,
  focusMatchId = null,
}: {
  clubSlug: string;
  clubTimezone: string;
  token: string;
  me: { id: string; firstName: string; lastName: string };
  /** Coach ou admin du club : mêmes cartes que l'admin (désigner, modifier, retirer, « pas besoin d'arbitre »). */
  canManage: boolean;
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
        setError(err instanceof ApiError ? err.message : "Impossible de charger les matchs.");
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
      <PageHeader
        title="Tables de marque"
        description={
          <>
            <span className="font-medium text-foreground">{me.firstName} {me.lastName}</span>.{" "}
            {canManage ? "Coach ou admin : tu peux désigner, remplacer ou retirer n'importe qui sur les matchs à domicile" : "Positionne-toi sur un poste libre des matchs à domicile"}
          </>
        }
        actions={
          <Button variant="ghost" onClick={onSignOut} icon={<LogOut />}>
            Ce n&apos;est pas moi
          </Button>
        }
      />

      <LeaderboardLink clubSlug={clubSlug} />

      {toast ? <Toast message={toast} /> : null}
      {error ? <ErrorState title="Chargement impossible" description={error} action={<Button onClick={refresh}>Réessayer</Button>} /> : null}

      {matches === null ? (
        error ? null : <ListSkeleton rows={3} />
      ) : (
        <>
          {start === currentSaturday ? <MyTables matches={matches} meId={me.id} timezone={clubTimezone} now={now} /> : null}
          <TablesWeeks
            matches={matches}
            timezone={clubTimezone}
            currentSaturday={currentSaturday}
            canManage={canManage}
            focusMatchId={focusMatchId}
            renderPosts={(match) =>
              canManage ? <TableMatchPosts client={client} match={match} onChanged={handleChanged} onStale={refresh} /> : <PublicMatchPosts clubSlug={clubSlug} token={token} meId={me.id} match={match} onChanged={handleChanged} />
            }
          />
        </>
      )}
    </div>
  );
}
