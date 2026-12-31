"use client";

import { cn } from "./cn";

/**
 * Contrôle segmenté en boutons (état local : formulaire, panneau de filtre), deux ou trois choix. Même apparence que
 * `SegmentedControl`, qui lui est piloté par l'URL (liens).
 */
export function ChoiceSegments<T extends string>({ label, value, items, onChange, className }: { label: string; value: T; items: readonly { value: T; label: string; /** Couleur du mot quand il est choisi (« Retard », « Absent·e »). */ tone?: "warning" | "danger" }[]; onChange: (next: T) => void; className?: string }) {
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
              active ? cn("bg-surface-raised font-semibold shadow-2", item.tone === "danger" ? "text-danger" : item.tone === "warning" ? "text-warning" : "text-foreground") : "text-muted hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
