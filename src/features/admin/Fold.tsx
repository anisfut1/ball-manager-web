import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

/** Carte repliable (`<details>` natif, clavier compris) : titre, compte ou précision, contenu. */
export function Fold({ icon, title, count, hint, open = false, children }: { icon: ReactNode; title: string; count?: number; hint?: ReactNode; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group surface-card overflow-hidden [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5">
        <span aria-hidden className="inline-flex [&_svg]:size-4">
          {icon}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="type-card text-foreground">{title}</span>
          {hint ? <span className="type-meta">{hint}</span> : null}
        </span>
        {count !== undefined ? <span className="type-numeric text-sm text-muted">{count}</span> : null}
        <ChevronDown aria-hidden className="ml-auto size-4 shrink-0 text-subtle transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <div className="border-t border-border">{children}</div>
    </details>
  );
}
