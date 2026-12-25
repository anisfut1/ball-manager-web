"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { LicensedAccessGate } from "@/features/licensed-access/LicensedAccessGate";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { publicTeamLife } from "@/lib/api/teamLife";
import { getDeviceTokens } from "@/lib/publicToken";
import { firstNamesByTeam } from "./planning-people";
import { PlanningView } from "./PlanningView";

/**
 * Planning de l'espace public : équipes de TOUS les liens de l'appareil
 * (enfants, équipes coachées), matchs + entraînements.
 */
export function PublicPlanningApp({ clubSlug, club }: { clubSlug: string; club: { name: string; timezone: string } }) {
  const { identity } = usePublicIdentity();
  const token = identity?.token;
  const load = useCallback(
    (period: { from: string; to: string }) => publicTeamLife.planning(clubSlug, [...new Set([token!, ...getDeviceTokens(clubSlug)])], { from: period.from, to: period.to }),
    [clubSlug, token],
  );

  // Plusieurs personnes sur l'appareil : dire de qui il s'agit. En cas de panne, le planning s'affiche sans les prénoms.
  const [firstNames, setFirstNames] = useState<Record<string, string[]>>();
  useEffect(() => {
    if (!token) return;
    const tokens = [...new Set([token, ...getDeviceTokens(clubSlug)])];
    if (tokens.length < 2) return;
    let cancelled = false;
    publicTeamLife
      .actionCenter(clubSlug, tokens)
      .then((center) => !cancelled && setFirstNames(firstNamesByTeam(center.people)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clubSlug, token]);

  if (identity === undefined) return <ListSkeleton rows={5} />;
  if (identity === null) return <LicensedAccessGate module="planning" />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Planning" description="Matchs et entraînements de tes équipes, semaine par semaine" />
      <PlanningView timezone={club.timezone} load={load} matchHref={(id) => `/public/${clubSlug}/matchs/${id}`} firstNames={firstNames} />
    </div>
  );
}
