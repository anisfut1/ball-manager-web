"use client";

import { cn } from "./cn";

/**
 * Contrôle segmenté en boutons (état local : formulaire, panneau de filtre), deux ou trois choix. Même apparence que
 * `SegmentedControl`, qui lui est piloté par l'URL (liens).
 */
export function ChoiceSegments<T extends string>({ label, value, items, onChange, className }: { label: string; value: T; items: readonly { value: T; label: string }[]; onChange: (next: T) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex w-full rounded-full bg-surface-sunken p-[3px] md:p-1", className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "min-h-11 md:min-h-[38px] min-w-0 flex-1 rounded-full px-2 text-[15px] font-medium leading-tight transition-[background-color,color] duration-[var(--duration-base)]",
              active ? "bg-surface-raised font-semibold text-foreground shadow-2" : "text-muted hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
