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
 * préservé). Piste grise, segment actif en blanc avec un filet.
 */
export function SegmentedControl({ items, label, className, size = "md" }: { items: SegmentItem[]; label: string; className?: string; size?: "sm" | "md" }) {
  return (
    <nav aria-label={label} className={cn("inline-flex min-w-0 max-w-full", className)}>
      <ul className="scrollbar-none flex w-full gap-0.5 overflow-x-auto rounded-full bg-surface-muted p-1">
        {items.map((item) => (
          <li key={item.href} className="flex-1 shrink-0">
            <Link
              href={item.href}
              scroll={false}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-[background-color,color,transform] duration-[var(--duration-spring)] ease-[var(--ease-spring)] active:scale-[0.94] [&_svg]:size-4",
                size === "sm" ? "h-8 px-2.5 text-[13px]" : "h-10 px-3.5 text-sm sm:h-9",
                item.active ? "bg-foreground text-surface-raised" : "text-muted hover:text-foreground",
              )}
            >
              {item.icon ? <span aria-hidden className={cn("inline-flex", "")}>{item.icon}</span> : null}
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
