"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Lock } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { AccountUnreachable } from "@/features/accounts/AccountUnreachable";
import type { MatchTeamLifeDto } from "@/lib/api/teamLife";
import { ConvocationEditor } from "./ConvocationEditor";
import { CoachOnly } from "./MatchTeamLifeBlocks";
import { isNotCoach } from "./not-coach";
import { clubTeamLifeClient, type TeamLifeClient } from "./team-life-client";

/** `/c/{slug}/matchs/{id}/convocation` : coach de l'équipe ou admin, avec son compte. */
export function ClubConvocationApp({ clubId, matchId, timezone, matchHref }: { clubId: string; matchId: string; timezone: string; matchHref: string }) {
  const client = useMemo(() => clubTeamLifeClient(clubId), [clubId]);
  const [refused, setRefused] = useState(false);
  const onHidden = useCallback(() => setRefused(true), []);
  return refused ? <Reserved matchHref={matchHref} /> : <ConvocationLoader client={client} matchId={matchId} timezone={timezone} matchHref={matchHref} onHidden={onHidden} />;
}

/** `/public/{slug}/matchs/{id}/convocation` : même page, pour le coach reconnu sur cet appareil. */
export function PublicConvocationApp({ clubSlug, matchId, timezone, matchHref }: { clubSlug: string; matchId: string; timezone: string; matchHref: string }) {
  const { identity, accountUnreachable, refresh } = usePublicIdentity();
  if (identity === undefined) return <ListSkeleton rows={6} />;
  // Compte illisible (panne) : ce n'est pas un refus.
  if (identity === null && accountUnreachable) return <AccountUnreachable onRetry={refresh} />;
  if (identity === null) return <Reserved matchHref={matchHref} />;
  return (
    <CoachOnly key={`${identity.token}:${matchId}`} clubSlug={clubSlug} activeToken={identity.token} fallback={<Reserved matchHref={matchHref} />}>
      {(client, onHidden) => <ConvocationLoader client={client} matchId={matchId} timezone={timezone} matchHref={matchHref} onHidden={onHidden} />}
    </CoachOnly>
  );
}

function ConvocationLoader({ client, matchId, timezone, matchHref, onHidden }: { client: TeamLifeClient; matchId: string; timezone: string; matchHref: string; onHidden: () => void }) {
  const [data, setData] = useState<MatchTeamLifeDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    client
      .match(matchId)
      .then((d) => !cancelled && setData(d))
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isNotCoach(err)) onHidden();
        else setError(err instanceof Error ? err.message : "À réessayer dans un instant.");
      });
    return () => {
      cancelled = true;
    };
  }, [client, matchId, onHidden, attempt]);

  if (error) return <ErrorState title="Convocation indisponible" description={error} action={<Button onClick={() => (setError(null), setAttempt((n) => n + 1))}>Réessayer</Button>} />;
  if (!data) return <ListSkeleton rows={6} />;
  // Rien ne s'écrit pour un match qui ne se jouera plus : pas de brouillon, pas d'aperçu.
  if (data.matchClosed) return <EmptyState icon={<Lock />} title="La convocation ne peut plus partir" description="Ce match est passé, annulé ou reporté." action={<ButtonLink href={matchHref}>Voir le match</ButtonLink>} />;
  return <ConvocationEditor client={client} data={data} timezone={timezone} matchHref={matchHref} />;
}

function Reserved({ matchHref }: { matchHref: string }) {
  return <EmptyState icon={<Lock />} title="Réservé au coach de l'équipe" description="La convocation se prépare par le coach de cette équipe ou un administrateur du club." action={<ButtonLink href={matchHref}>Voir le match</ButtonLink>} />;
}
