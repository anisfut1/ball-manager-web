"use client";

import { cn } from "@/components/ui/cn";

/** Filtre par catégories en boutons à bascule : « Toutes » + une par catégorie présente. */
export function CategoryFilter({ options, selection, onToggle, onClear }: { options: { category: string | null; label: string }[]; selection: readonly (string | null)[]; onToggle: (category: string | null) => void; onClear: () => void }) {
  const pill = (on: boolean) => cn("inline-flex h-9 items-center rounded-full border px-3 text-[13px] font-medium transition-colors", on ? "border-foreground bg-foreground text-surface-raised" : "border-border-strong bg-surface-raised text-foreground hover:bg-surface-hover");
  return (
    <div role="group" aria-label="Filtrer par catégorie" className="flex flex-wrap gap-2">
      <button type="button" aria-pressed={selection.length === 0} onClick={onClear} className={pill(selection.length === 0)}>
        Toutes
      </button>
      {options.map((o) => {
        const on = selection.includes(o.category);
        return (
          <button key={String(o.category)} type="button" aria-pressed={on} onClick={() => onToggle(o.category)} className={pill(on)}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
