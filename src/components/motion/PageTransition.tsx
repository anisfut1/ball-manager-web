"use client";

import { ViewTransition, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * Changement de page : l'ancienne s'efface (120 ms), la nouvelle monte de
 * 8 px (320 ms). L'en-tête, nommé `site-header`, ne bouge pas.
 * Navigateur sans View Transitions : la page change sans animation.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <ViewTransition key={pathname} enter="page-in" exit="page-out" default="none">
      <div className="flex flex-1 flex-col">{children}</div>
    </ViewTransition>
  );
}
