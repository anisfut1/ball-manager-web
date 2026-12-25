"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { LicensedAccessGate } from "@/features/licensed-access/LicensedAccessGate";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { getDeviceTokens } from "@/lib/publicToken";
import { teamPollError } from "./errors";
import { loadManagedTeams, type ManagedTeam } from "./managed-teams";

/** Porte des écrans de sondage du coach : identité reconnue, puis au moins une équipe à gérer. */
export function CoachGate({ clubSlug, children }: { clubSlug: string; children: (coach: { teams: ManagedTeam[]; tokens: string[] }) => ReactNode }) {
  const { identity } = usePublicIdentity();
  if (identity === undefined) return <ListSkeleton rows={4} />;
  if (identity === null) return <LicensedAccessGate module="team" />;
  return (
    <Managed key={identity.token} clubSlug={clubSlug} activeToken={identity.token}>
      {children}
    </Managed>
  );
}

function Managed({ clubSlug, activeToken, children }: { clubSlug: string; activeToken: string; children: (coach: { teams: ManagedTeam[]; tokens: string[] }) => ReactNode }) {
  const tokens = useMemo(() => [...new Set([activeToken, ...getDeviceTokens(clubSlug)])], [clubSlug, activeToken]);
  const [state, setState] = useState<{ teams: ManagedTeam[] | null; error: string | null }>({ teams: null, error: null });
  const load = useCallback(() => {
    loadManagedTeams(clubSlug, tokens).then(
      (teams) => setState({ teams, error: null }),
      (error: unknown) => setState({ teams: null, error: teamPollError(error, "Tes équipes n'ont pas pu être chargées.") }),
    );
  }, [clubSlug, tokens]);
  useEffect(load, [load]);

  if (state.error) {
    return (
      <ErrorState
        title="Sondages indisponibles"
        description={state.error}
        action={
          <Button
            onClick={() => {
              setState({ teams: null, error: null });
              load();
            }}
          >
            Réessayer
          </Button>
        }
      />
    );
  }
  if (!state.teams) return <ListSkeleton rows={4} />;
  if (state.teams.length === 0) {
    return <EmptyState icon={<Lock />} title="Réservé aux coachs" description="Seuls les coachs, pour leurs équipes, et les administrateurs du club posent des questions à une équipe." action={<ButtonLink href={`/public/${clubSlug}/accueil`}>Retour à l&apos;accueil</ButtonLink>} />;
  }
  return <>{children({ teams: state.teams, tokens })}</>;
}
