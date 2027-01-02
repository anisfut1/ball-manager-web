"use client";

import { useMemo } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { LicensedAccessGate } from "@/features/licensed-access/LicensedAccessGate";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { PodiumCard } from "@/features/tables/PodiumCard";
import { accountToken, isAccountToken } from "@/lib/account/client";
import { BoardView } from "./BoardView";
import type { TablePerson } from "./PublicMatchPosts";
import { useLeaderboard } from "./use-leaderboard";

/**
 * Onglet Tables de l'espace public : identification (`LicensedAccessGate`), puis tableau de positionnement (`BoardView`).
 * L'identité est partagée par tout l'espace public (`PublicIdentityProvider`, posé par le layout) — par compte (celui de
 * l'espace club compris) ou ancien lien personnel.
 */
export function PublicTablesApp({ clubSlug, clubTimezone, focusMatchId }: { clubSlug: string; clubTimezone: string; focusMatchId: string | null }) {
  const { identity, account, viewer, forget, signOut } = usePublicIdentity();
  // Un compte suit plusieurs personnes, chacune avec son jeton. Par lien personnel, seuls les jetons sont connus, pas les prénoms : la personne affichée.
  const family = useMemo<TablePerson[]>(() => (identity && isAccountToken(identity.token) ? (account?.people ?? []).filter((p) => p.status === "active" && p.licencieId !== identity.licencie.id).map((p) => ({ id: p.licencieId, firstName: p.firstName, token: accountToken(p.licencieId) })) : []), [account, identity]);

  if (identity === undefined) return <ListSkeleton rows={4} />;
  if (identity === null) return <Visitor clubSlug={clubSlug} />;
  return (
    <BoardView
      // Une autre personne : rien de la précédente ne reste à l'écran.
      key={identity.token}
      clubSlug={clubSlug}
      clubTimezone={clubTimezone}
      token={identity.token}
      me={identity.licencie}
      family={family}
      canManage={identity.tables.canManage}
      totals={identity.isClubAdmin || identity.derogationRequests.canManage}
      accessHref={viewer?.isClubAdmin && viewer.clubSession ? `/c/${clubSlug}/joueurs/acces` : null}
      onTokenRefused={forget}
      onSignOut={signOut}
      focusMatchId={focusMatchId}
    />
  );
}

/** Sans personne reconnue : le podium reste visible de tous (retour du club, 2026-10-08). */
function Visitor({ clubSlug }: { clubSlug: string }) {
  const board = useLeaderboard(clubSlug, null);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Tables de marque" />
      <div className="w-full max-w-[26rem]">
        <PodiumCard board={board} href={`/public/${clubSlug}/tables/classement`} />
      </div>
      <LicensedAccessGate module="tables" />
    </div>
  );
}
