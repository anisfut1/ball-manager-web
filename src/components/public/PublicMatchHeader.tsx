"use client";

import type { ReactNode } from "react";
import { CalendarRange } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { ListHeader } from "@/components/ui/ListHeader";
import { canBookVenues, hasDerogationAccess, usePublicIdentity } from "@/features/public/PublicIdentityProvider";

/** Titre de Matchs, Résultats et Dérogations dans l'espace public (plans 27 et 38) : Dérogations n'existe que pour qui y a droit. */
export function PublicMatchHeader({ clubSlug, active, description, actions }: { clubSlug: string; active: "matchs" | "resultats" | "derogations"; description: string; actions?: ReactNode }) {
  const { identity } = usePublicIdentity();
  const tabs = [
    { segment: "matchs", label: "Matchs" },
    { segment: "resultats", label: "Résultats" },
    ...(identity && hasDerogationAccess(identity) ? [{ segment: "derogations", label: "Dérogations" }] : []),
  ];
  // L'entrée n'existe que pour qui réserve les gymnases ; sans elle, la mise en page reste celle de tout le monde.
  const booking =
    active === "matchs" && identity && canBookVenues(identity) ? (
      <ButtonLink href={`/public/${clubSlug}/matchs/reservation-salle`} icon={<CalendarRange />}>
        Réservation de salle
      </ButtonLink>
    ) : undefined;
  return <ListHeader title="Matchs" description={description} actions={actions ?? booking} tabs={tabs.map((t) => ({ href: `/public/${clubSlug}/${t.segment}`, label: t.label, active: t.segment === active }))} />;
}
