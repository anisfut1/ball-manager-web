"use client";

import type { ReactNode } from "react";
import { CalendarRange } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { BackButton, PageContainer } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/States";
import { LicensedAccessGate } from "@/features/licensed-access/LicensedAccessGate";
import { canBookVenues, usePublicIdentity } from "@/features/public/PublicIdentityProvider";

/** Espace licencié : pour qui a le rôle. La page ne contient que des matchs déjà publics : on réserve l'outil, pas un secret. */
export function VenueBookingAccess({ clubSlug, children }: { clubSlug: string; children: ReactNode }) {
  const { identity } = usePublicIdentity();
  if (identity && canBookVenues(identity)) return children;
  return (
    <PageContainer className="gap-6">
      <BackButton href={`/public/${clubSlug}/matchs`} label="Matchs" />
      {identity === undefined ? (
        <ListSkeleton rows={5} />
      ) : identity === null ? (
        <LicensedAccessGate module="booking" />
      ) : (
        <EmptyState icon={<CalendarRange />} title="Réservé au coordinateur et aux administrateurs" description="Un administrateur du club peut te donner ce rôle dans ta fiche." action={<ButtonLink href={`/public/${clubSlug}/matchs`}>Voir les matchs</ButtonLink>} />
      )}
    </PageContainer>
  );
}
