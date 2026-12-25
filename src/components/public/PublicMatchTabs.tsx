"use client";

import { TabsNav } from "@/components/ui/Tabs";
import { hasDerogationAccess, usePublicIdentity } from "@/features/public/PublicIdentityProvider";

/** Onglets de Matchs dans l'espace public (plan 27) : Dérogations n'existe que pour qui y a droit. */
export function PublicMatchTabs({ clubSlug, active }: { clubSlug: string; active: "matchs" | "resultats" | "derogations" }) {
  const { identity } = usePublicIdentity();
  const tabs = [
    { segment: "matchs", label: "Matchs" },
    { segment: "resultats", label: "Résultats" },
    ...(identity && hasDerogationAccess(identity) ? [{ segment: "derogations", label: "Dérogations" }] : []),
  ];
  return <TabsNav label="Onglets de Matchs" items={tabs.map((t) => ({ href: `/public/${clubSlug}/${t.segment}`, label: t.label, active: t.segment === active }))} />;
}
