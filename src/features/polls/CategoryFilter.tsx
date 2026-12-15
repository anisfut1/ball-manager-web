"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Filter, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { ChoiceChip, TextAction } from "./PickerDisclosure";
import { toggleCategory } from "./results";

export interface CategoryFilterOption {
  category: string | null;
  label: string;
  /** Effectif affiché sur la puce. */
  count?: number;
}

/**
 * Filtre par catégories d'âge : un bouton qui ouvre un panneau de puces.
 * La sélection du panneau ne s'applique qu'avec « Appliquer » ; les étiquettes
 * (×) et « Tout effacer » du bandeau s'appliquent tout de suite. Échap et le
 * clic extérieur ferment sans appliquer ; le focus revient sur le bouton.
 */
export function CategoryFilter({ options, selection, onApply }: { options: CategoryFilterOption[]; selection: readonly (string | null)[]; onApply: (next: (string | null)[]) => void }) {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<(string | null)[]>([]);
  const active = selection.length > 0;
  const labelOf = (category: string | null) => options.find((o) => o.category === category)?.label ?? category ?? "Sans catégorie";

  function openPanel() {
    setDraft([...selection]);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("button")?.focus();
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div ref={rootRef} className="relative">
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => (open ? close() : openPanel())}
          className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] font-medium transition-colors", active ? "border-foreground bg-surface-raised text-foreground" : "border-border-strong bg-surface-raised text-foreground hover:bg-surface-hover")}
        >
          <Filter aria-hidden className="size-4" strokeWidth={1.5} />
          {active ? (
            <>
              Catégories
              <span aria-label={`${selection.length} sélectionnée${selection.length > 1 ? "s" : ""}`} className="type-numeric inline-flex min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 text-[11px] text-surface-raised">
                {selection.length}
              </span>
            </>
          ) : (
            "Catégories : toutes"
          )}
          <ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} strokeWidth={1.5} />
        </button>
        {open ? (
          <div ref={panelRef} id={panelId} role="group" aria-label="Filtrer par catégorie" className="absolute left-0 top-[calc(100%+6px)] z-50 flex w-[min(28rem,calc(100vw-2rem))] flex-col gap-3 rounded-[var(--radius-md)] border border-border bg-surface-raised p-3 shadow-3 [animation:rise-in_var(--duration-base)_var(--ease-out)]">
            <div className="flex flex-wrap gap-2">
              {options.map((o) => (
                <ChoiceChip key={String(o.category)} on={draft.includes(o.category)} label={o.label} count={o.count} onClick={() => setDraft((d) => toggleCategory(d, o.category))} />
              ))}
            </div>
            <div className="flex items-center justify-between gap-3">
              <TextAction onClick={() => setDraft([])}>Tout effacer</TextAction>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  onApply(draft);
                  close();
                }}
              >
                Appliquer
              </Button>
            </div>
          </div>
        ) : null}
      </div>
      {active ? (
        <>
          <ul aria-label="Catégories filtrées" className="flex flex-wrap items-center gap-2">
            {selection.map((category) => (
              <li key={String(category)} className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-muted pl-3 pr-1 text-[13px] font-medium text-foreground">
                {labelOf(category)}
                <button type="button" aria-label={`Retirer ${labelOf(category)}`} onClick={() => onApply(selection.filter((c) => c !== category))} className="inline-flex size-6 items-center justify-center rounded-full hover:bg-surface-hover">
                  <X aria-hidden className="size-3.5" strokeWidth={1.5} />
                </button>
              </li>
            ))}
          </ul>
          <TextAction onClick={() => onApply([])}>Tout effacer</TextAction>
        </>
      ) : null}
    </div>
  );
}
