import type { ReactNode } from "react";
import { cn } from "./cn";
import { TabsNav } from "./Tabs";

export interface HeaderTab {
  href: string;
  label: string;
  active: boolean;
  count?: ReactNode;
}

/**
 * Titre d'une page de liste (REGLES_UI.md §1). Une page qui a des sœurs (Matchs, Résultats, Dérogations) montre leur
 * sélecteur : à droite du titre sur ordinateur, dessous sur téléphone. Le titre est toujours la page ouverte.
 */
export function ListHeader({ title, heading, tabs = [], description, actions }: { /** Nom de la section : titre par défaut, et nom du sélecteur. */ title: string; /** Titre quand le mot du sélecteur ne suffit pas : « Dérogations » › « Dérogations FBI ». */ heading?: string; tabs?: HeaderTab[]; description: ReactNode; actions?: ReactNode }) {
  const sisters = tabs.length > 1;
  // Cinq pages ne tiennent pas à côté d'un long titre (« Synchronisation ») : le sélecteur passe dessous.
  const beside = sisters && tabs.length < 5;
  return (
    <header className={cn("grid gap-x-8 gap-y-4", (beside || Boolean(actions)) && "lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-y-3")}>
      <div className={cn("text-reflow flex flex-col gap-1.5", beside && "lg:contents")}>
        <h1 className="text-[2rem] font-semibold leading-[1.06] tracking-[-0.042em] text-foreground lg:text-[3.25rem]">{heading ?? tabs.find((tab) => tab.active)?.label ?? title}</h1>
        <p className={cn("text-[15px] leading-snug text-muted sm:text-[17px]", beside && !actions && "lg:col-span-2 lg:row-start-2")}>{description}</p>
      </div>
      {sisters ? <TabsNav label={`Pages de ${title}`} items={tabs} className={cn(beside && "lg:col-start-2 lg:row-start-1")} /> : null}
      {actions ? <div className="flex flex-wrap items-center gap-2 lg:justify-end">{actions}</div> : null}
    </header>
  );
}
