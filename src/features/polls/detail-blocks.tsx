"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/components/ui/cn";
import type { PollResultsDto } from "@/lib/api/polls";
import { percent } from "./format";

/** Blocs de la page d'un sondage, les mêmes pour le club et pour les coachs. */

/** Une barre noire par choix : « 8 voix, 57 % » de ceux qui ont répondu. */
export function PollBars({ options, answered }: { options: PollResultsDto["options"]; answered: number }) {
  return (
    <ul className="flex flex-col gap-4">
      {options.map((o) => {
        const pct = percent(o.count, answered);
        return (
          <li key={o.id} className="flex flex-col gap-2">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-reflow text-base font-semibold tracking-[-0.02em] text-foreground">{o.label}</span>
              <span className="type-numeric shrink-0 text-sm text-muted">
                {o.count} voix, {pct} %
              </span>
            </p>
            <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-surface-sunken">
              <span className="block h-full rounded-full bg-foreground" style={{ width: `${pct}%` }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export const POLL_ROW = "flex min-h-16 w-full items-center gap-4 py-3 text-left [&_svg]:shrink-0";

export const PollRowText = ({ title, detail }: { title: string; detail?: string }) => (
  <span className="text-reflow min-w-0 flex-1">
    <span className="block text-base font-semibold tracking-[-0.02em]">{title}</span>
    {detail ? <span className="block text-sm text-muted">{detail}</span> : null}
  </span>
);

/** Téléphone : une ligne qui s'ouvre sur place. Ordinateur : toujours ouverte, la place ne manque pas. */
export function PollFold({ icon, title, detail, children }: { icon: ReactNode; title: string; detail: string; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <section aria-labelledby={`${id}-t`} className="lg:py-5">
      <h2 id={`${id}-t`} className="type-section text-foreground max-lg:sr-only">
        {title}
      </h2>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className={cn(POLL_ROW, "text-foreground lg:hidden [&>svg]:size-[21px]")}>
        {icon}
        <PollRowText title={title} detail={detail} />
        <ChevronDown aria-hidden className={cn("text-subtle transition-transform", open && "rotate-180")} />
      </button>
      <div id={id} className={cn("pb-4 lg:pb-0 lg:pt-3", !open && "max-lg:hidden")}>
        {children}
      </div>
    </section>
  );
}
