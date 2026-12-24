"use client";

import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { TabIndicator } from "@/components/motion/TabIndicator";
import { cn } from "./cn";

export interface TabItem {
  href: string;
  label: string;
  icon?: ReactNode;
  active: boolean;
  /** Nombre, ou compteur rendu côté serveur (peut ne rien afficher). */
  count?: ReactNode;
}

/**
 * Onglets de navigation (URL = état, donc partageable et compatible
 * retour arrière). Onglet actif : texte principal souligné, `aria-current="page"`.
 */
export function TabsNav({ items, label, className }: { items: TabItem[]; label: string; className?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  return (
    <nav aria-label={label} className={cn("-mx-4 border-b border-border px-4 sm:mx-0 sm:px-0", className)}>
      <ul ref={ref} className="scrollbar-none relative flex gap-1 overflow-x-auto">
        {items.map((item) => (
          <li key={item.href} className="shrink-0">
            <Link
              href={item.href}
              scroll={false}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "group relative flex h-11 items-center gap-2 px-3 text-sm transition-colors duration-[var(--duration-base)] [&_svg]:size-4",
                item.active ? "font-medium text-foreground" : "text-muted hover:text-foreground",
              )}
            >
              {item.icon ? <span aria-hidden className={cn("inline-flex", item.active ? "text-foreground" : "text-subtle group-hover:text-muted")}>{item.icon}</span> : null}
              {item.label}
              {item.count !== undefined ? (
                <span className={"type-numeric text-[13px] leading-5 text-muted empty:hidden"}>{item.count}</span>
              ) : null}
            </Link>
          </li>
        ))}
        <TabIndicator containerRef={ref} className="bottom-0 bg-accent" />
      </ul>
    </nav>
  );
}
