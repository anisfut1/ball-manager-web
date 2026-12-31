import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import type { DayGroup } from "./group-by-day";

/**
 * Une seule carte, jour par jour (plan 38 : jamais une carte à moitié vide).
 * La date n'est écrite qu'une fois, en tête de son jour. `@container` : les
 * lignes placent leurs boutons à droite dès que la carte est assez large.
 */
export function DayList<T>({ groups, itemKey, render, counted = false, className }: { groups: DayGroup<T>[]; itemKey: (item: T) => string; render: (item: T) => ReactNode; /** « 2 rendez-vous » à droite du jour. */ counted?: boolean; className?: string }) {
  return (
    <ol className={cn("surface-card @container overflow-hidden", className)}>
      {groups.map((g) => (
        <li key={g.key} className="border-t border-border first:border-t-0">
          <h3 className="flex items-baseline justify-between gap-3 px-4 pt-4 text-[13px] font-semibold text-muted sm:px-5">
            {g.label}
            {counted && g.items.length > 1 ? <span className="font-normal">{g.items.length} rendez-vous</span> : null}
          </h3>
          <ul className="px-4 sm:px-5">
            {g.items.map((item) => (
              <li key={itemKey(item)} className="border-t border-border first:border-t-0">
                {render(item)}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** Repère d'une ligne : l'heure de début, celle de fin en petit dessous. */
export function TimeMark({ start, end, struck, children }: { start: ReactNode; end?: ReactNode; struck?: boolean; children?: ReactNode }) {
  return (
    <span className="flex w-12 shrink-0 flex-col items-start">
      <span className={cn("type-numeric text-[17px] leading-snug text-foreground", struck && "line-through")}>{start}</span>
      {end ? <span className="type-numeric text-[13px] font-normal text-muted">{end}</span> : null}
      {children}
    </span>
  );
}
