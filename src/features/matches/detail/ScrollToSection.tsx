"use client";

import { useEffect } from "react";

const SETTLE_MS = 5000;

/**
 * Amène à un bloc de la page ouverte par une ancienne adresse (`?tab=emarque`), et y reste le temps que le reste se
 * charge au-dessus. Le premier geste de la personne reprend la main.
 */
export function ScrollToSection({ id }: { id: string }) {
  useEffect(() => {
    const target = document.getElementById(id);
    if (!target) return;
    const align = () => target.scrollIntoView({ block: "start" });
    align();
    const observer = new ResizeObserver(align);
    // Tout ce qui peut le pousser : la page au-dessus, ses voisins, et lui-même.
    for (const element of [target, target.parentElement, target.closest("main")]) if (element) observer.observe(element);
    const stop = () => observer.disconnect();
    const timer = setTimeout(stop, SETTLE_MS);
    const gestures = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    for (const gesture of gestures) window.addEventListener(gesture, stop, { once: true, passive: true });
    return () => {
      stop();
      clearTimeout(timer);
      for (const gesture of gestures) window.removeEventListener(gesture, stop);
    };
  }, [id]);
  return null;
}
