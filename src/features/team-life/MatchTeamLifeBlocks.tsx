"use client";

import { Fragment, useCallback, useMemo, useState, type ReactNode } from "react";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { getDeviceTokens } from "@/lib/publicToken";
import { ActionCenter, useActionCenter } from "./ActionCenter";
import { MatchTeamLifePanel } from "./MatchTeamLifePanel";
import { clubTeamLifeClient, publicTeamLifeClient, type TeamLifeClient } from "./team-life-client";

/** Fiche match, espace club : coach de l'équipe / admin (sinon l'API répond 403 et le bloc n'apparaît pas). */
export function ClubMatchTeamLifeBlock({ clubId, matchId, timezone, matchHref }: { clubId: string; matchId: string; timezone: string; matchHref: string }) {
  const client = useMemo(() => clubTeamLifeClient(clubId), [clubId]);
  return <MatchTeamLifePanel client={client} matchId={matchId} timezone={timezone} matchHref={matchHref} />;
}

/**
 * Fiche match, espace public : coach de l'équipe / admin reconnu sur cet
 * appareil ; rien pour les autres visiteurs. L'onglet ouvert sur l'accueil
 * peut être celui d'un enfant : les autres personnes sont essayées ensuite,
 * pour qu'un coach qui est aussi parent retrouve toujours son bloc.
 */
export function PublicMatchTeamLifeBlock({ clubSlug, matchId, timezone, matchHref }: { clubSlug: string; matchId: string; timezone: string; matchHref: string }) {
  const { identity } = usePublicIdentity();
  if (!identity) return null;
  return (
    <CoachOnly key={`${identity.token}:${matchId}`} clubSlug={clubSlug} activeToken={identity.token}>
      {(client, onHidden) => <MatchTeamLifePanel client={client} matchId={matchId} timezone={timezone} matchHref={matchHref} tablesHref={`/public/${clubSlug}/tables?match=${matchId}`} onHidden={onHidden} />}
    </CoachOnly>
  );
}

/** Essaie chaque personne de l'appareil jusqu'à celle que l'API accepte ; `fallback` si aucune n'est coach. */
export function CoachOnly({ clubSlug, activeToken, fallback = null, children }: { clubSlug: string; activeToken: string; fallback?: ReactNode; children: (client: TeamLifeClient, onHidden: () => void) => ReactNode }) {
  const [tokens] = useState(() => [...new Set([activeToken, ...getDeviceTokens(clubSlug)])]);
  const [index, setIndex] = useState(0);
  const token = tokens[index];
  const client = useMemo(() => (token ? publicTeamLifeClient(clubSlug, token) : null), [clubSlug, token]);
  const next = useCallback(() => setIndex((i) => i + 1), []);
  if (!client) return fallback;
  return <Fragment key={token}>{children(client, next)}</Fragment>;
}

/**
 * Fiche match, espace public : ce que la famille a à faire pour CE match
 * (disponibilité, convocation « Je confirme », maillots). Destination des
 * liens de convocation (`…/matchs/{id}#convocation`) sur le web comme dans
 * l'app iOS. Rien si la personne n'a rien à faire pour ce match.
 */
export function PublicMatchFamilyBlock({ clubSlug, matchId, timezone }: { clubSlug: string; matchId: string; timezone: string }) {
  const { identity } = usePublicIdentity();
  if (!identity) return null;
  return <FamilyActions key={identity.token} clubSlug={clubSlug} matchId={matchId} timezone={timezone} token={identity.token} />;
}

function FamilyActions({ clubSlug, matchId, timezone, token }: { clubSlug: string; matchId: string; timezone: string; token: string }) {
  const center = useActionCenter(clubSlug, token);
  return <ActionCenter clubSlug={clubSlug} timezone={timezone} {...center} matchId={matchId} />;
}
