import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";

/** Ligne repliable de la carte de gestion : titre, précision, et une action toujours visible (jamais cachée par le repli). */
export function ToolRow({ icon, title, hint, badge, action, open, onToggle, children }: { icon: ReactNode; title: string; hint: ReactNode; badge?: ReactNode; action?: ReactNode; open: boolean; onToggle: () => void; children: ReactNode }) {
  const bodyId = useId();
  return (
    <div>
      <div className="flex min-h-14 items-center gap-2 pr-3 sm:pr-4">
        <button type="button" aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={onToggle} className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-md py-2 pl-4 text-left">
          <span aria-hidden className="inline-flex shrink-0 text-subtle [&_svg]:size-4 [&_svg]:stroke-[1.5]">
            {icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 text-[15px] font-medium text-foreground">
              {title}
              {badge}
            </span>
            <span className="type-meta block">{hint}</span>
          </span>
          <ChevronDown aria-hidden className={`order-last size-4 shrink-0 text-subtle transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
        </button>
        {action}
      </div>
      {open ? (
        <div id={bodyId} className="flex flex-col gap-4 border-t border-border bg-surface px-4 py-4">
          {children}
        </div>
      ) : null}
    </div>
  );
}
