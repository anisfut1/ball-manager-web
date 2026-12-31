"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "./cn";

export interface TabItem {
  href: string;
  label: string;
  active: boolean;
  /** Nombre, ou compteur rendu côté serveur (peut ne rien afficher). */
  count?: ReactNode;
}

/**
 * Pages sœurs d'une section : un sélecteur en verre (plan 38, proposition B), le même partout. Chaque choix est une
 * page (URL = état, partageable, retour arrière). À ne pas confondre avec `SegmentedControl`, gris, qui change la vue
 * d'une même page.
 */
export function TabsNav({ items, label, className }: { items: TabItem[]; label: string; className?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const activeHref = items.find((item) => item.active)?.href;

  // Mobile : la barre défile jusqu'à l'onglet actif (jamais la page), y compris
  // quand un compteur arrivé après coup décale les onglets.
  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    const reveal = () => {
      const active = list.querySelector('[aria-current="page"]')?.getBoundingClientRect();
      if (!active) return;
      const box = list.getBoundingClientRect();
      if (active.left < box.left) list.scrollLeft += active.left - box.left;
      else if (active.right > box.right) list.scrollLeft += active.right - box.right;
    };
    reveal();
    const observer = new MutationObserver(reveal);
    for (const link of list.querySelectorAll("a")) observer.observe(link, { subtree: true, childList: true });
    return () => observer.disconnect();
  }, [activeHref]);

  return (
    <nav aria-label={label} className={cn("min-w-0 max-w-full", className)}>
      <ul ref={ref} className="scrollbar-none surface-glass surface-floating flex w-full overflow-x-auto rounded-full p-[5px] sm:w-fit sm:max-w-full">
        {items.map((item) => (
          <li key={item.href} className="flex-1 shrink-0 sm:flex-none">
            <Link
              href={item.href}
              scroll={false}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 text-[15px] transition-colors duration-[var(--duration-base)] sm:px-5",
                item.active ? "bg-black/[0.07] font-semibold text-foreground" : "font-medium text-muted hover:text-foreground",
              )}
            >
              {item.label}
              {item.count !== undefined ? <span className="type-numeric text-[13px] leading-5 text-muted empty:hidden">{item.count}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
