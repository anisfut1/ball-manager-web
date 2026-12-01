import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/** Raccourci de navigation : une ligne de liste (icône, titre, précision, flèche). */
export function QuickLink({ href, icon, title, description }: { href: string; icon: ReactNode; title: string; description: string }) {
  return (
    <Link href={href} className="group flex min-h-12 items-center gap-3 px-4 py-3 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover">
      <span aria-hidden className="inline-flex text-subtle [&_svg]:size-4 [&_svg]:stroke-[1.5]">
        {icon}
      </span>
      <span className="text-reflow flex flex-1 flex-col">
        <span className="text-sm font-medium text-foreground">{title}</span>
        <span className="text-[13px] text-muted">{description}</span>
      </span>
      <ChevronRight aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-subtle group-hover:text-foreground" />
    </Link>
  );
}
