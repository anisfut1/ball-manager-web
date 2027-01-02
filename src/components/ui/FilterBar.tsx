"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { cn } from "./cn";
import { Sheet } from "./Sheet";

const WIDE = "(min-width: 768px)";

/**
 * LE bouton de filtre, le même sur toutes les pages de liste (REGLES_UI.md §1). Il dit ce qui est choisi ; noir avec une
 * croix dès qu'un filtre est posé. Le panneau monte du bas sur téléphone, s'ouvre sous le bouton sur ordinateur.
 * `add` : l'action « + » de la page, toujours à sa droite.
 */
export function FilterBar({ label, resetHref, onReset, add, round = false, children }: { label: string; /** Adresse sans aucun filtre ; `null` : rien n'est filtré. */ resetHref: string | null; /** À la place de l'adresse, quand le filtre n'y est pas (Joueurs). */ onReset?: () => void; add?: ReactNode; /** Bouton rond à côté d'un sélecteur (Tables) : une pastille si un filtre est posé ; la page écrit son nom dessous. Son panneau part du bord gauche du premier parent `relative`, et tient dans le `@container` qui l'entoure. */ round?: boolean; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState<"sheet" | "panel" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const close = () => setOpen(null);

  useEffect(() => {
    if (open !== "panel") return;
    const button = trigger.current;
    root.current?.querySelector<HTMLElement>("[data-filter-panel] button, [data-filter-panel] a, [data-filter-panel] input:checked")?.focus();
    const onPointer = (event: PointerEvent) => !root.current?.contains(event.target as Node) && setOpen(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      // Le panneau fermé emportait le focus : on le rend au bouton, sauf s'il est déjà ailleurs.
      if (document.activeElement === document.body) button?.focus();
    };
  }, [open]);

  const on = resetHref !== null || onReset !== undefined;
  const triggerProps = {
    "aria-label": `Filtrer : ${label}`,
    "aria-haspopup": "dialog" as const,
    "aria-expanded": open !== null,
    "aria-controls": open === "panel" ? panelId : undefined,
    onClick: () => setOpen((current) => (current ? null : window.matchMedia(WIDE).matches ? "panel" : "sheet")),
  };
  const resetClass = "mr-[3px] inline-flex size-11 shrink-0 items-center justify-center rounded-full md:size-10";
  const cross = (
    <span aria-hidden className="inline-flex size-[34px] items-center justify-center rounded-full bg-white/20">
      <X className="size-[17px]" />
    </span>
  );
  return (
    <div
      ref={root}
      className={cn("flex items-center gap-2", round ? "shrink-0" : "relative min-w-0")}
      onBlur={(event) => open === "panel" && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && setOpen(null)}
    >
      {round ? (
        <button ref={trigger} type="button" {...triggerProps} title="Filtrer" className="relative inline-flex size-[50px] shrink-0 items-center justify-center rounded-full bg-surface-raised text-foreground hover:bg-surface-hover md:size-[46px]">
          <SlidersHorizontal aria-hidden strokeWidth={1.9} className="size-[19px]" />
          {on ? <span aria-hidden className="absolute right-0.5 top-0.5 size-3 rounded-full bg-foreground ring-2 ring-surface" /> : null}
        </button>
      ) : (
        <div className={cn("flex h-[50px] min-w-0 flex-1 items-center rounded-full md:h-[46px] md:max-w-[22rem] md:flex-none", on ? "bg-foreground text-surface-raised" : "bg-surface-raised text-foreground")}>
          <button
            ref={trigger}
            type="button"
            {...triggerProps}
            className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-full pl-[18px] pr-2 text-left text-base font-semibold tracking-[-0.02em]"
          >
            <SlidersHorizontal aria-hidden strokeWidth={1.9} className="size-[19px] shrink-0" />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {on ? null : <ChevronDown aria-hidden className="mr-2 size-[18px] shrink-0 text-muted" />}
          </button>
          {onReset ? (
            <button
              type="button"
              aria-label="Enlever les filtres"
              className={resetClass}
              onClick={() => {
                setOpen(null);
                onReset();
              }}
            >
              {cross}
            </button>
          ) : resetHref !== null ? (
            <Link href={resetHref} scroll={false} onClick={() => setOpen(null)} aria-label="Enlever les filtres" className={resetClass}>
              {cross}
            </Link>
          ) : null}
        </div>
      )}
      {add}
      {open === "panel" ? (
        <div id={panelId} data-filter-panel role="dialog" aria-label="Filtrer" className={cn("absolute left-0 top-[calc(100%+10px)] z-40 rounded-[var(--radius-xl)] bg-surface-raised p-6 shadow-4 [animation:rise-in_var(--duration-base)_var(--ease-out)]", round ? "w-[min(35rem,100cqw)]" : "w-[35rem] max-w-[calc(100vw-3rem)]")}>
          {children(close)}
        </div>
      ) : null}
      <Sheet open={open === "sheet"} onClose={close} title="Filtrer" side="bottom">
        {children(close)}
      </Sheet>
    </div>
  );
}

/** Titre d'un groupe dans le panneau. */
export function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section role="group" aria-labelledby={id} className="flex flex-col gap-2.5">
      <h3 id={id} className="px-0.5 text-sm font-semibold text-muted">
        {title}
      </h3>
      {children}
    </section>
  );
}
