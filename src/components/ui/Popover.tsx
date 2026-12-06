"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";

/**
 * Menu déroulant minimal (bouton + panneau) : Échap et clic extérieur
 * ferment, `aria-expanded` sur le déclencheur. Utilisé par le switcher
 * d'espace et le menu utilisateur.
 *
 * Clavier : à l'ouverture le focus va sur le premier `menuitem` ; flèches
 * haut/bas font tourner entre les `menuitem` ; Échap (ou le choix d'un
 * élément via `close`) ferme et rend le focus au déclencheur. Échap est
 * intercepté en phase de capture quand le menu est ouvert, pour ne fermer
 * que le menu (et pas une `Sheet` parente).
 */
export function Popover({
  trigger,
  children,
  label,
  align = "start",
  side = "bottom",
  className,
  panelClassName,
}: {
  trigger: (props: { open: boolean; toggle: () => void; "aria-expanded": boolean; "aria-haspopup": "menu" }) => ReactNode;
  children: (close: () => void) => ReactNode;
  label: string;
  align?: "start" | "end";
  side?: "bottom" | "top";
  className?: string;
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Incrémenté à chaque fermeture « clavier / choix » : l'effet rend alors le focus au déclencheur.
  const [restoreTick, setRestoreTick] = useState(0);
  const closeAndRestore = useCallback(() => {
    setOpen(false);
    setRestoreTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (restoreTick === 0) return;
    const trigger = rootRef.current?.firstElementChild;
    if (trigger instanceof HTMLElement) trigger.focus();
  }, [restoreTick]);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        closeAndRestore();
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      if (!rootRef.current?.contains(event.target as Node)) return;
      const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
      if (items.length === 0) return;
      event.preventDefault();
      const index = items.indexOf(document.activeElement as HTMLElement);
      const next = event.key === "ArrowDown" ? (index + 1) % items.length : index <= 0 ? items.length - 1 : index - 1;
      items[next].focus();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, closeAndRestore]);

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {trigger({ open, toggle: () => setOpen((v) => !v), "aria-expanded": open, "aria-haspopup": "menu" })}
      {open ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          className={cn(
            "absolute z-50 min-w-full rounded-[var(--radius-md)] border border-border bg-surface-raised p-1.5 shadow-3 [animation:rise-in_var(--duration-base)_var(--ease-out)]",
            side === "bottom" ? "top-[calc(100%+6px)]" : "bottom-[calc(100%+6px)]",
            align === "start" ? "left-0" : "right-0",
            panelClassName,
          )}
        >
          {children(closeAndRestore)}
        </div>
      ) : null}
    </div>
  );
}

export const menuItemClass =
  "flex min-h-10 w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 text-left text-sm text-foreground transition-colors duration-150 hover:bg-surface-muted focus-visible:bg-surface-muted [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted";
