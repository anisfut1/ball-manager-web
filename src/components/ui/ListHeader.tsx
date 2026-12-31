import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface HeaderTab {
  href: string;
  label: string;
  active: boolean;
}

/**
 * Titre d'une page de liste (REGLES_UI.md §1), toujours à la même hauteur. Une page qui a des sœurs (Matchs, Résultats,
 * Dérogations) les montre à la place du titre : la page ouverte est en noir et reste le `h1`.
 */
export function ListHeader({ title, tabs = [], description, actions }: { title: string; tabs?: HeaderTab[]; description: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="text-reflow flex flex-col gap-1.5">
        {tabs.length > 1 ? (
          <nav aria-label={`Pages de ${tabs[0]!.label}`}>
            <ul className="flex flex-wrap items-baseline gap-x-[clamp(0.875rem,4.6vw,1.25rem)] text-[clamp(1.125rem,5.9vw,1.4375rem)] font-semibold leading-[1.15] tracking-[-0.035em] sm:gap-x-6 sm:text-[1.875rem] 2xl:gap-x-8 2xl:text-[2.75rem] 2xl:tracking-[-0.045em]">
              {tabs.map((tab) => (
                <li key={tab.href}>
                  <Link href={tab.href} aria-current={tab.active ? "page" : undefined} className={cn("inline-flex min-h-11 items-center transition-colors duration-150", tab.active ? "text-foreground" : "text-[#8a8a8f] hover:text-foreground")}>
                    {tab.active ? <h1>{tab.label}</h1> : tab.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : (
          <h1 className="flex min-h-11 items-center text-[2rem] font-semibold leading-[1.06] tracking-[-0.042em] text-foreground lg:text-[3.25rem]">{title}</h1>
        )}
        <p className="text-[15px] leading-snug text-muted sm:text-[17px]">{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">{actions}</div> : null}
    </header>
  );
}
