"use client";

import type { KeyboardEvent } from "react";
import { cn } from "./cn";

/**
 * Contrôle segmenté en boutons (état local : formulaire, panneau de filtre), deux ou trois choix. Même apparence que
 * `SegmentedControl`, qui lui est piloté par l'URL (liens).
 */
export function ChoiceSegments<T extends string>({ label, value, items, onChange, className, disabled = false }: { label: string; value: T; items: readonly { value: T; label: string; /** Couleur du mot quand il est choisi (« Retard », « Absent·e »). */ tone?: "warning" | "danger" }[]; onChange: (next: T) => void; className?: string; /** Pendant un envoi : le choix ne bouge plus. */ disabled?: boolean }) {
  // Un seul arrêt de tabulation par groupe ; les flèches passent d'un choix à l'autre.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const index = (items.findIndex((item) => item.value === value) + step + items.length) % items.length;
    onChange(items[index]!.value);
    event.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")[index]?.focus();
  };
  return (
    <div role="radiogroup" onKeyDown={onKeyDown} aria-label={label} className={cn("flex w-full rounded-full bg-surface-sunken p-[3px] md:p-1", className)}>
      {items.map((item, index) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            disabled={disabled}
            aria-checked={active}
            tabIndex={active || (index === 0 && !items.some((i) => i.value === value)) ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={cn(
              "disabled:opacity-60 min-h-11 md:min-h-[38px] min-w-0 flex-1 rounded-full px-2 text-[15px] font-medium leading-tight max-[359px]:px-0.5 max-[359px]:text-[13px] transition-[background-color,color] duration-[var(--duration-base)]",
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
