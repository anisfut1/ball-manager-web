"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { cn } from "@/components/ui/cn";

/**
 * Le trait de l'onglet actif glisse vers le nouvel onglet au lieu de
 * disparaître puis réapparaître. Il suit l'élément `[aria-current="page"]`
 * du conteneur. Pas d'animation au premier rendu, seulement aux changements.
 */
export function TabIndicator({ containerRef, className, inset = 12, edge = "bottom" }: { containerRef: RefObject<HTMLElement | null>; className?: string; inset?: number; edge?: "bottom" | "top" }) {
  const [pos, setPos] = useState<{ x: number; w: number } | null>(null);
  const ready = useRef(false);
  const [animate, setAnimate] = useState(false);

  // Pas `useLayoutEffect` : l'indicateur est un enfant du conteneur, dont la ref n'est
  // attachée qu'après les effets de layout de ses enfants (le trait n'apparaissait jamais).
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const measure = () => {
      const active = container.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) {
        setPos(null);
        return;
      }
      const c = container.getBoundingClientRect();
      const a = active.getBoundingClientRect();
      setPos({ x: a.left - c.left + container.scrollLeft + inset, w: Math.max(0, a.width - inset * 2) });
    };
    measure();
    if (!ready.current) {
      ready.current = true;
      requestAnimationFrame(() => setAnimate(true));
    }
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    // L'onglet actif change quand la route change : on suit l'attribut, pas l'URL.
    const mo = new MutationObserver(measure);
    mo.observe(container, { subtree: true, attributes: true, attributeFilter: ["aria-current"], childList: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [containerRef, inset]);

  if (!pos) return null;
  return (
    <span
      aria-hidden
      data-ready={animate ? "true" : undefined}
      className={cn("tab-indicator", edge === "bottom" ? "-bottom-px" : "top-0", className)}
      style={{ ["--ind-x" as string]: `${pos.x}px`, ["--ind-w" as string]: String(pos.w) }}
    />
  );
}
