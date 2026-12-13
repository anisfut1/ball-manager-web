"use client";

import { cn } from "@/components/ui/cn";

/**
 * Contrôle segmenté en boutons (état local d'un formulaire). Même apparence que
 * `SegmentedControl`, qui lui est piloté par l'URL (liens).
 */
export function ChoiceSegments<T extends string>({ label, value, items, onChange, className }: { label: string; value: T; items: readonly { value: T; label: string }[]; onChange: (next: T) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex w-full gap-0.5 overflow-x-auto rounded-full bg-surface-muted p-1 scrollbar-none", className)}>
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
              "h-10 flex-1 shrink-0 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-[background-color,color,transform] duration-[var(--duration-spring)] ease-[var(--ease-spring)] active:scale-[0.94] sm:h-9",
              active ? "bg-foreground text-surface-raised" : "text-muted hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
