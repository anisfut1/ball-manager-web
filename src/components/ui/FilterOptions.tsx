"use client";

import { useId } from "react";
import { cn } from "./cn";
import { Mark } from "./Mark";

/** Un seul choix dans le panneau de filtre, une ligne chacun avec son nombre. À mettre dans `FilterBar`. */
export function FilterOptions<T extends string>({ label, value, options, onChange, onDone }: { label: string; value: T; options: readonly { value: T; label: string; count?: number }[]; onChange: (next: T) => void; /** Choix fait au doigt ou à la souris, ou Entrée : on peut refermer. Les flèches, elles, parcourent la liste. */ onDone: () => void }) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="divide-y divide-border">
      {options.map((option) => {
        const on = option.value === value;
        return (
          <label
            key={option.value}
            onClick={(event) => {
              if (event.detail === 0) return;
              event.preventDefault();
              onChange(option.value);
              onDone();
            }}
            className="flex min-h-[52px] cursor-pointer items-center gap-4 py-2">
            <span className={cn("text-reflow min-w-0 flex-1 text-base tracking-[-0.02em] text-foreground", on ? "font-semibold" : "font-medium")}>{option.label}</span>
            {option.count !== undefined ? <span className="type-numeric text-sm text-muted">{option.count}</span> : null}
            <input type="radio" name={name} checked={on} onChange={() => onChange(option.value)} onKeyDown={(event) => event.key === "Enter" && onDone()} className="peer sr-only" />
            <Mark checked={on} />
          </label>
        );
      })}
    </div>
  );
}
