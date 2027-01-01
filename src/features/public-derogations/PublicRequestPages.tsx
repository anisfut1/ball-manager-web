"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { BackButton } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { derogationClient, type DerogationSource } from "@/features/derogation-requests/client";
import { RequestThread } from "@/features/derogation-requests/RequestThread";
import { RequestWizard } from "@/features/derogation-requests/RequestWizard";
import { hasDerogationAccess, usePublicIdentity, type PublicIdentity } from "@/features/public/PublicIdentityProvider";
import { ApiError } from "@/lib/api/client";
import type { DerogationContextDto, DerogationRequestDetailDto } from "@/lib/api/derogationRequests";
import { PublicDerogationsApp } from "./PublicDerogationsApp";

/**
 * Sous-pages publiques des demandes de dérogation (nouvelle demande,
 * conversation) : même identité que l'onglet (lien personnel mémorisé), même
 * composants que l'espace club. Sans identité ou sans rôle → l'écran
 * d'accueil de l'onglet (identification / accès réservé).
 */
function useGate(clubSlug: string, clubName: string): { identity: PublicIdentity | null; fallback: React.ReactNode } {
  const { identity } = usePublicIdentity();
  if (identity === undefined) return { identity: null, fallback: <ListSkeleton rows={4} /> };
  if (identity === null || !hasDerogationAccess(identity)) return { identity: null, fallback: <PublicDerogationsApp clubSlug={clubSlug} clubName={clubName} /> };
  return { identity, fallback: null };
}

function useLoad<T>(source: DerogationSource | null, load: (source: DerogationSource) => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string; data: T | null; error: Error | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!source) return;
    let cancelled = false;
    load(source)
      .then((data) => !cancelled && setState({ key, data, error: null }))
      .catch((error: unknown) => !cancelled && setState({ key, data: null, error: error instanceof Error ? error : new Error("À réessayer dans un instant.") }));
    return () => {
      cancelled = true;
    };
    // `load` est stable par construction (fonction déclarée par l'appelant pour cette clé).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, key, attempt]);
  const retry = useCallback(() => {
    setState(null);
    setAttempt((n) => n + 1);
  }, []);
  return [state?.key === key ? state : null, retry] as const;
}

function LoadError({ error, onForget, onRetry }: { error: Error; onForget: () => void; onRetry: () => void }) {
  if (error instanceof ApiError && error.isUnauthorized) {
    return <ErrorState title="Lien personnel expiré" description="Ton lien a été remplacé ou révoqué. Demande un nouveau lien depuis l'onglet Dérogations." action={<Button onClick={onForget}>Demander un nouveau lien</Button>} />;
  }
  const missing = error instanceof ApiError && error.isNotFound;
  return <ErrorState title={missing ? "Demande introuvable" : "Demande indisponible"} description={error.message} action={missing ? undefined : <Button onClick={onRetry}>Réessayer</Button>} />;
}

export function PublicNewRequestPage({ clubSlug, clubName, initialMatchId }: { clubSlug: string; clubName: string; initialMatchId: string | null }) {
  const { forget } = usePublicIdentity();
  const { identity, fallback } = useGate(clubSlug, clubName);
  const source = useMemo<DerogationSource | null>(() => (identity ? { kind: "public", clubSlug, token: identity.token } : null), [clubSlug, identity]);
  const [loaded, retry] = useLoad<DerogationContextDto>(source, (s) => derogationClient(s).context(), "context");
  const base = `/public/${clubSlug}/derogations`;
  if (fallback) return fallback;

  return (
    <div className="flex flex-col gap-6">
      {loaded?.data ? null : <BackButton href={base} label="Dérogations" />}
      {loaded?.error ? <LoadError error={loaded.error} onForget={forget} onRetry={retry} /> : !loaded?.data || !source ? <ListSkeleton rows={4} /> : <RequestWizard source={source} basePath={base} context={loaded.data} initialMatchId={initialMatchId} />}
    </div>
  );
}

export function PublicRequestThreadPage({ clubSlug, clubName, requestId, justSent }: { clubSlug: string; clubName: string; requestId: string; justSent: boolean }) {
  const { forget } = usePublicIdentity();
  const { identity, fallback } = useGate(clubSlug, clubName);
  const source = useMemo<DerogationSource | null>(() => (identity ? { kind: "public", clubSlug, token: identity.token } : null), [clubSlug, identity]);
  const [loaded, retry] = useLoad<[DerogationRequestDetailDto, DerogationContextDto]>(source, (s) => Promise.all([derogationClient(s).get(requestId), derogationClient(s).context()]), requestId);
  if (fallback) return fallback;

  return (
    <div className="flex flex-col gap-5">
      <BackButton href={`/public/${clubSlug}/derogations`} label="Dérogations" />
      {loaded?.error ? (
        <LoadError error={loaded.error} onForget={forget} onRetry={retry} />
      ) : !loaded?.data || !source ? (
        <ListSkeleton rows={5} />
      ) : (
        <RequestThread key={loaded.data[0].id} source={source} initial={loaded.data[0]} timezone={loaded.data[1].timezone} venues={loaded.data[1].venues} manager={loaded.data[1].canManage} justSent={justSent} />
      )}
    </div>
  );
}
