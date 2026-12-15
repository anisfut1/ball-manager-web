"use client";

import { useId, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { plural } from "./format";

/**
 * Menu dépliant d'un sélecteur : une ligne de résumé (titre, nombre de choix,
 * liste tronquée) qui bascule le contenu. Replié par défaut ; déplié d'office
 * quand il apparaît sans aucune sélection.
 */
export function PickerDisclosure({ title, count, summary, children }: { title: string; count: number; summary: string; children: ReactNode }) {
  const panelId = useId();
  const [open, setOpen] = useState(count === 0);
  return (
    <div className="rounded-[var(--radius-md)] border border-border bg-surface-raised">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-left transition-colors hover:bg-surface-hover"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm font-medium text-foreground">
            {title} · {plural(count, "sélectionnée", "sélectionnées")}
          </span>
          <span className="truncate text-[13px] text-muted">{summary || "Aucune sélection"}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-foreground">
          {open ? "Replier" : "Modifier"}
          <ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} strokeWidth={1.5} />
        </span>
      </button>
      <div id={panelId} hidden={!open} className="flex flex-col gap-4 border-t border-border p-3">
        {children}
      </div>
    </div>
  );
}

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
