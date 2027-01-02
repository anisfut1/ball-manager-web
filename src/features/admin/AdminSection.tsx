import type { ReactNode } from "react";
import { ListHeader } from "@/components/ui/ListHeader";
import { ADMIN_SECTIONS, type AdminSectionKey, type AdminTabKey } from "./admin-sections";

/**
 * En-tête commun des pages d'administration : le titre est la page ouverte, le sélecteur montre ses sœurs (REGLES_UI.md
 * §1), puis ce qui est propre à la page (phrase, états, actions).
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
  description: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  const { title, tabs } = ADMIN_SECTIONS[section];
  const current = (tabs as readonly { key: string; heading?: string }[]).find((tab) => tab.key === active);
  const tabCounts: Partial<Record<string, ReactNode>> = counts ?? {};
  return (
    <div className="flex flex-col gap-4">
      <ListHeader
        title={title}
        heading={current?.heading}
        description={description}
        tabs={tabs.map((tab) => ({ href: `/c/${clubSlug}/admin/${tab.segment}`, label: tab.label, active: tab.key === active, count: tabCounts[tab.key] }))}
      />
      {meta || actions ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">{meta}</div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
