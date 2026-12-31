"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover, menuItemClass } from "@/components/ui/Popover";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";

export interface JourneeOption {
  saturday: string;
  label: string;
  count: number;
  href: string;
  active: boolean;
  isCurrent: boolean;
}

/** « Week-end du 3 au 4 octobre » → « 3 et 4 octobre ». */
function shortLabel(label: string): string {
  return label.replace(/^Week-end du /, "").replace(" au ", " et ");
}

function JourneeList({ options, close }: { options: JourneeOption[]; close: () => void }) {
  const activeRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div role="listbox" aria-label="Journées de la saison" className="max-h-80 overflow-y-auto overscroll-contain">
      {options.map((option) => (
        <Link
          key={option.saturday}
          ref={option.active ? activeRef : undefined}
          role="option"
          aria-selected={option.active}
          href={option.href}
          scroll={false}
          onClick={close}
          className={cn(menuItemClass, "min-h-11", option.active && "bg-surface-muted")}
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">{option.label}</span>
            {option.isCurrent ? <span className="text-xs text-muted">Cette semaine</span> : null}
          </span>
          <span className="type-numeric shrink-0 text-xs text-muted">
            {option.count} match{option.count > 1 ? "s" : ""}
          </span>
          {option.active ? <Check aria-hidden className="!text-subtle" /> : <span className="w-4 shrink-0" />}
        </Link>
      ))}
    </div>
  );
}

const arrowClass = "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-raised text-foreground transition-colors duration-150 [&_svg]:size-5";

/**
 * Ligne « semaine » du modèle de page (REGLES_UI.md §1), ici une journée = un week-end, matchs de la semaine inclus. Retour
 * du club, 2026-10-01 : « faut un sélecteur en haut pour choisir sa journée ». Les flèches sautent aux journées qui ont des
 * matchs ; toucher les dates donne toute la saison. Tout est lien (URL = état).
 */
export function JourneePicker({ options, prevHref, nextHref, currentHref, className }: { options: JourneeOption[]; prevHref: string | null; nextHref: string | null; currentHref: string | null; className?: string }) {
  const active = options.find((o) => o.active);
  return (
    <nav aria-label="Choisir la journée" className={cn("flex min-w-0 flex-col items-center gap-1", className)}>
      <div className="flex w-full min-w-0 items-center gap-2">
        {prevHref ? (
          <Link href={prevHref} scroll={false} aria-label="Journée précédente" title="Journée précédente" className={cn(arrowClass, "hover:bg-surface-hover")}>
            <ChevronLeft aria-hidden />
          </Link>
        ) : (
          <span aria-hidden className={cn(arrowClass, "opacity-40")}>
            <ChevronLeft />
          </span>
        )}
        <Popover
          label="Journées de la saison"
          className="min-w-0 flex-1 md:min-w-[15rem]"
          panelClassName="left-1/2 w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2"
          trigger={({ toggle, ...aria }) => (
            <button type="button" onClick={toggle} {...aria} className="flex min-h-11 w-full min-w-0 flex-col items-center justify-center rounded-full px-3 leading-tight transition-colors duration-150 hover:bg-[rgb(0_0_0/0.04)]">
              <span className="flex max-w-full items-center gap-1 text-lg font-semibold tracking-[-0.024em] text-foreground">
                <span className="truncate">{active ? shortLabel(active.label) : "Choisir une journée"}</span>
                <ChevronDown aria-hidden className="size-[18px] shrink-0 text-muted" />
              </span>
              {active ? (
                <span className="type-meta truncate">
                  {active.count} match{active.count > 1 ? "s" : ""}
                  {active.isCurrent ? " · cette semaine" : ""}
                </span>
              ) : null}
            </button>
          )}
        >
          {(close) => <JourneeList options={options} close={close} />}
        </Popover>
        {nextHref ? (
          <Link href={nextHref} scroll={false} aria-label="Journée suivante" title="Journée suivante" className={cn(arrowClass, "hover:bg-surface-hover")}>
            <ChevronRight aria-hidden />
          </Link>
        ) : (
          <span aria-hidden className={cn(arrowClass, "opacity-40")}>
            <ChevronRight />
          </span>
        )}
      </div>
      {currentHref ? (
        <Link href={currentHref} scroll={false} className={buttonClasses({ variant: "ghost", size: "sm", className: "min-h-11 md:min-h-9" })}>
          Cette semaine
        </Link>
      ) : null}
    </nav>
  );
}
