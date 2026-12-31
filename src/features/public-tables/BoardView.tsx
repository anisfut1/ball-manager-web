"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { listPublicTableAssignments, type PublicTableAssignmentsForMatchDto } from "@/lib/api/publicTables";
import { ApiError } from "@/lib/api/client";
import { addDaysToDateString, currentOrNextWeekendSaturday, weeksRangeFromSaturday } from "@/lib/timezone";
import { CalendarCheck, ChevronDown, ChevronLeft, LogOut } from "lucide-react";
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
import { WEEKS_SHOWN } from "@/features/tables/table-weeks";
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
  /** Première semaine montrée, et combien. */
  const [period, setPeriod] = useState({ saturday: currentSaturday, weeks: WEEKS_SHOWN });
  const [matches, setMatches] = useState<PublicTableAssignmentsForMatchDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const refresh = useCallback(() => {
    const { from, to } = weeksRangeFromSaturday(period.saturday, period.weeks, clubTimezone);
    listPublicTableAssignments(clubSlug, token, { from, to, calledOff: true })
      .then((result) => {
        setMatches(result.matches);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.isUnauthorized) {
          onTokenRefused();
          return;
        }
        setError(err instanceof ApiError ? err.message : "Impossible de charger les matchs.");
      });
  }, [clubSlug, clubTimezone, period, token, onTokenRefused]);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `refresh` change avec `period`, on ne veut relancer QUE sur ces dépendances explicites.
  }, [clubSlug, token, period]);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timeout);
  }, [toast]);

  function handleChanged(message: string) {
    setToast(message);
    refresh();
  }

  const current = period.saturday === currentSaturday;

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
      {error ? <ErrorState title="Chargement impossible" description={error} /> : null}

      {matches === null ? (
        <ListSkeleton rows={3} />
      ) : (
        <>
          {current ? <MyTables matches={matches} meId={me.id} timezone={clubTimezone} now={now} /> : null}
          <TablesWeeks
            key={period.saturday}
            matches={matches}
            timezone={clubTimezone}
            currentSaturday={currentSaturday}
            canManage={canManage}
            focusMatchId={focusMatchId}
            renderPosts={(match) =>
              canManage ? <TableMatchPosts client={client} match={match} onChanged={handleChanged} /> : <PublicMatchPosts clubSlug={clubSlug} token={token} meId={me.id} match={match} onChanged={handleChanged} />
            }
          />
        </>
      )}
      <nav aria-label="Autres semaines" className="flex flex-wrap justify-between gap-2">
        <Button variant="ghost" icon={<ChevronLeft />} onClick={() => setPeriod({ saturday: addDaysToDateString(period.saturday, -7 * WEEKS_SHOWN), weeks: WEEKS_SHOWN })}>
          Semaines passées
        </Button>
        {current ? (
          <Button variant="ghost" icon={<ChevronDown />} onClick={() => setPeriod({ ...period, weeks: period.weeks + WEEKS_SHOWN })}>
            Voir plus loin
          </Button>
        ) : (
          <Button variant="secondary" icon={<CalendarCheck />} onClick={() => setPeriod({ saturday: currentSaturday, weeks: WEEKS_SHOWN })}>
            Revenir à cette semaine
          </Button>
        )}
      </nav>
    </div>
  );
}
