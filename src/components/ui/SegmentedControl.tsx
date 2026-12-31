import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface SegmentItem {
  href: string;
  label: string;
  icon?: ReactNode;
  active: boolean;
}

/**
 * Contrôle segmenté piloté par l'URL (filtres partageables, retour arrière
 * préservé). Piste grise, segment actif en blanc.
 * Deux ou trois choix (REGLES_UI.md §1) : au-delà, le bouton de filtre.
 */
export function SegmentedControl({ items, label, className, size = "md" }: { items: SegmentItem[]; label: string; className?: string; size?: "sm" | "md" }) {
  return (
    <nav aria-label={label} className={cn("inline-flex min-w-0 max-w-full", className)}>
      <ul className="scrollbar-none flex w-full overflow-x-auto rounded-full bg-surface-sunken p-[3px] md:p-1">
        {items.map((item) => (
          <li key={item.href} className="flex-1 shrink-0">
            <Link
              href={item.href}
              scroll={false}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-[background-color,color,transform] duration-[var(--duration-spring)] ease-[var(--ease-spring)] [&_svg]:size-4",
                size === "sm" ? "h-11 px-3 text-sm md:h-8" : "h-11 px-3.5 md:h-[38px] text-[15px]",
                item.active ? "bg-surface-raised font-semibold text-foreground shadow-2" : "text-muted hover:text-foreground",
              )}
            >
              {item.icon ? <span aria-hidden className="inline-flex">{item.icon}</span> : null}
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
