"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/components/ui/cn";

/** Puce à bascule : `aria-pressed` et une coche quand elle est sélectionnée. */
export function ChoiceChip({ on, onClick, label, count }: { on: boolean; onClick: () => void; label: string; count?: number }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors", on ? "border-foreground bg-foreground text-surface-raised" : "border-border-strong bg-surface-raised text-foreground hover:bg-surface-hover")}
    >
      {on ? <Check aria-hidden className="size-3.5" strokeWidth={2} /> : null}
      {label}
      {count !== undefined ? <span className="type-numeric opacity-70">{count}</span> : null}
    </button>
  );
}

/** Lien-bouton discret (« Tout sélectionner », « Effacer »). */
export function TextAction({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="rounded-[var(--radius-sm)] text-[13px] font-medium text-foreground underline underline-offset-2 hover:text-muted">
      {children}
    </button>
  );
}
