"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * Premier rendu de la page (HTML serveur déjà affiché) : on ne recompte pas,
 * le chiffre final est déjà à l'écran. Les navigations suivantes comptent.
 */
let hydrated = false;

/**
 * Un chiffre qui arrive se compte : de 0 (ou de l'ancienne valeur) à la
 * nouvelle, en 600 ms, courbe de sortie. Avec « réduire les animations »,
 * rien ne bouge.
 */
export function CountUp({ value, duration = 600, className }: { value: number; duration?: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef<number | null>(null);

  useLayoutEffect(() => {
    const first = from.current === null;
    const start = first ? (hydrated ? 0 : value) : (from.current ?? value);
    from.current = value;
    if (!hydrated) setTimeout(() => (hydrated = true), 0);
    if (start === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    setShown(start);
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + (value - start) * eased));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return (
    <span className={className} aria-label={String(value)}>
      <span aria-hidden className="tabular-nums">
        {shown}
      </span>
    </span>
  );
}
