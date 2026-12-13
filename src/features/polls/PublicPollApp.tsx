"use client";

import { useEffect, useMemo, useState } from "react";
import { Vote } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { ApiError } from "@/lib/api/client";
import { publicPolls, type PollPublicDetailDto } from "@/lib/api/polls";
import { getDeviceTokens } from "@/lib/publicToken";
import { LicensedAccessGate } from "@/features/licensed-access/LicensedAccessGate";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { PollAnswerScreen, type PollAnswerClient } from "./PollAnswerScreen";

type State = { kind: "loading" } | { kind: "missing" } | { kind: "failed" } | { kind: "ready"; detail: PollPublicDetailDto };

/**
 * Écran de réponse, cible des notifications (`/public/{slug}/sondages/{id}`) : mêmes
 * liens et même porte que les autres pages de l'espace licencié. Tous les liens de
 * l'appareil sont envoyés ensemble : le back ne renvoie que les personnes destinataires.
 */
export function PublicPollApp({ clubSlug, pollId, timezone }: { clubSlug: string; pollId: string; timezone: string }) {
  const { identity } = usePublicIdentity();
  if (identity === undefined) return <ListSkeleton rows={4} />;
  if (identity === null) return <LicensedAccessGate module="home" />;
  return <Loaded key={identity.token} clubSlug={clubSlug} pollId={pollId} timezone={timezone} activeToken={identity.token} />;
}

function Loaded({ clubSlug, pollId, timezone, activeToken }: { clubSlug: string; pollId: string; timezone: string; activeToken: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const tokens = useMemo(() => [...new Set([activeToken, ...getDeviceTokens(clubSlug)])], [clubSlug, activeToken]);
  const client = useMemo<PollAnswerClient>(() => ({ respond: (licencieId, answer) => publicPolls.respond(clubSlug, tokens, pollId, { licencieId, ...answer }) }), [clubSlug, tokens, pollId]);

  useEffect(() => {
    let cancelled = false;
    publicPolls.detail(clubSlug, tokens, pollId).then(
      (detail) => !cancelled && setState({ kind: "ready", detail }),
      (error: unknown) => !cancelled && setState(error instanceof ApiError && error.isNotFound ? { kind: "missing" } : { kind: "failed" }),
    );
    return () => {
      cancelled = true;
    };
  }, [clubSlug, tokens, pollId]);

  if (state.kind === "loading") return <ListSkeleton rows={4} />;
  if (state.kind === "missing") return <PollUnavailable clubSlug={clubSlug} />;
  if (state.kind === "failed") return <ErrorState title="Le sondage n'a pas pu être chargé" description="Vérifie ta connexion puis recharge la page." />;
  return <PollAnswerScreen initial={state.detail} client={client} timezone={timezone} />;
}

/** 404 `POLL_NOT_FOUND` : inconnu, clos depuis longtemps ou pas destinataire (même réponse pour tous). */
export function PollUnavailable({ clubSlug }: { clubSlug: string }) {
  return (
    <EmptyState
      icon={<Vote />}
      title="Ce sondage n'est pas disponible"
      description="Il n'existe plus, ou il ne t'est pas destiné."
      action={
        <ButtonLink href={`/public/${clubSlug}/accueil`} variant="primary">
          Retour à l&apos;accueil
        </ButtonLink>
      }
    />
  );
}

