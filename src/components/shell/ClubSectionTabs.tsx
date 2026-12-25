import { TabsNav } from "@/components/ui/Tabs";
import type { ClubRole } from "@/lib/permissions/roles";
import { clubSection, type ClubSectionKey, type ClubTabKey } from "./club-sections";

/** Onglets d'une section de l'espace club, sous le titre de la page. Un seul onglet permis : pas de barre. */
export function ClubSectionTabs<S extends ClubSectionKey>({ clubSlug, section, active, roles }: { clubSlug: string; section: S; active: ClubTabKey<S>; roles: readonly ClubRole[] }) {
  const { title, tabs } = clubSection(clubSlug, section, roles);
  if (tabs.length < 2) return null;
  return <TabsNav label={`Onglets de ${title}`} items={tabs.map((t) => ({ href: t.href, label: t.label, active: t.key === active }))} />;
}
