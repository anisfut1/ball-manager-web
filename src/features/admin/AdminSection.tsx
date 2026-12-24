import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { TabsNav } from "@/components/ui/Tabs";
import { ADMIN_SECTIONS, type AdminSectionKey, type AdminTabKey } from "./admin-sections";

/**
 * En-tête commun des pages d'administration à onglets : titre de la section,
 * barre d'onglets, puis introduction de l'onglet courant (description, badges
 * et actions propres à la page).
 */
export function AdminSection<S extends AdminSectionKey>({
  clubSlug,
  section,
  active,
  counts,
  description,
  meta,
  actions,
}: {
  clubSlug: string;
  section: S;
  active: AdminTabKey<S>;
  /** Compteur par onglet, ex. `suiviTabCounts(clubId)`. */
  counts?: Partial<Record<AdminTabKey<S>, ReactNode>>;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  const { title, description: sectionDescription, tabs } = ADMIN_SECTIONS[section];
  const tabCounts: Partial<Record<string, ReactNode>> = counts ?? {};
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} description={sectionDescription} />
      <TabsNav
        label={`Onglets de ${title}`}
        items={tabs.map((tab) => ({ href: `/c/${clubSlug}/admin/${tab.segment}`, label: tab.label, active: tab.key === active, count: tabCounts[tab.key] }))}
      />
      {description || meta || actions ? (
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="text-reflow flex flex-col gap-2">
            {description ? <p className="max-w-2xl text-[15px] text-muted">{description}</p> : null}
            {meta ? <div className="flex flex-wrap items-center gap-2">{meta}</div> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:justify-end">{actions}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
