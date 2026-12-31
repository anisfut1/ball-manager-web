"use client";

import type { ReactNode } from "react";
import { ListHeader } from "@/components/ui/ListHeader";
import { hasDerogationAccess, usePublicIdentity } from "@/features/public/PublicIdentityProvider";

/** Titre de Matchs, Résultats et Dérogations dans l'espace public (plans 27 et 38) : Dérogations n'existe que pour qui y a droit. */
export function PublicMatchHeader({ clubSlug, active, description, actions }: { clubSlug: string; active: "matchs" | "resultats" | "derogations"; description: string; actions?: ReactNode }) {
  const { identity } = usePublicIdentity();
  const tabs = [
    { segment: "matchs", label: "Matchs" },
    { segment: "resultats", label: "Résultats" },
    ...(identity && hasDerogationAccess(identity) ? [{ segment: "derogations", label: "Dérogations" }] : []),
  ];
  return <ListHeader title="Matchs" description={description} actions={actions} tabs={tabs.map((t) => ({ href: `/public/${clubSlug}/${t.segment}`, label: t.label, active: t.segment === active }))} />;
}
