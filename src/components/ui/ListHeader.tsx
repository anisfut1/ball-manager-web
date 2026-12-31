import type { ReactNode } from "react";
import { cn } from "./cn";
import { TabsNav } from "./Tabs";

export interface HeaderTab {
  href: string;
  label: string;
  active: boolean;
}

/**
 * Titre d'une page de liste (REGLES_UI.md §1). Une page qui a des sœurs (Matchs, Résultats, Dérogations) montre leur
 * sélecteur : à droite du titre sur ordinateur, dessous sur téléphone. Le titre est toujours la page ouverte.
 */
export function ListHeader({ title, tabs = [], description, actions }: { /** Nom de la section : titre par défaut, et nom du sélecteur. */ title: string; tabs?: HeaderTab[]; description: string; actions?: ReactNode }) {
  const sisters = tabs.length > 1;
  return (
    <header className={cn("grid gap-x-8 gap-y-4", (sisters || Boolean(actions)) && "lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-y-3")}>
      <div className={cn("text-reflow flex flex-col gap-1.5", sisters && "lg:contents")}>
        <h1 className="text-[2rem] font-semibold leading-[1.06] tracking-[-0.042em] text-foreground lg:text-[3.25rem]">{tabs.find((tab) => tab.active)?.label ?? title}</h1>
        <p className={cn("text-[15px] leading-snug text-muted sm:text-[17px]", sisters && !actions && "lg:col-span-2 lg:row-start-2")}>{description}</p>
      </div>
      {sisters ? <TabsNav label={`Pages de ${title}`} items={tabs} className="lg:col-start-2 lg:row-start-1" /> : null}
      {actions ? <div className="flex flex-wrap items-center gap-2 lg:justify-end">{actions}</div> : null}
    </header>
  );
}
