"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { TABLE_ROLES, TABLE_ROLE_LABELS } from "@/features/tables/role-labels";
import { calledOffLabel, slotOf } from "@/features/tables/table-weeks";
import type { TableAssignmentRole, TableAssignmentsForMatchDto } from "@/lib/api/tables";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";

interface Duty {
  match: TableAssignmentsForMatchDto["match"];
  role: TableAssignmentRole;
}

/** « Ta prochaine table », avec sa date ; les suivantes se déplient. Rien si la personne n'en a pas. */
export function NextTable({ matches, meId, timezone, now, matchHref }: { matches: TableAssignmentsForMatchDto[]; meId: string; timezone: string; now: Date; matchHref: (matchId: string) => string }) {
  const [open, setOpen] = useState(false);
  const duties = matches
    .filter((m) => !calledOffLabel(m) && m.match.matchDatetime !== null && new Date(m.match.matchDatetime) > now)
    .sort((a, b) => a.match.matchDatetime!.localeCompare(b.match.matchDatetime!))
    .flatMap((m): Duty[] => TABLE_ROLES.filter((role) => slotOf(m, role)?.licencie.id === meId).map((role) => ({ match: m.match, role })));
  const [next, ...others] = duties;
  if (!next) return null;
  return (
    <section aria-label="Ta prochaine table" className="surface-card divide-y divide-border">
      <DutyRow duty={next} timezone={timezone} href={matchHref(next.match.id)} first />
      {open ? others.map((duty) => <DutyRow key={`${duty.match.id}:${duty.role}`} duty={duty} timezone={timezone} href={matchHref(duty.match.id)} />) : null}
      {others.length ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-center gap-1 px-4 text-sm font-medium text-muted hover:text-foreground">
          {open ? "Voir moins" : `et ${others.length} autre${others.length > 1 ? "s" : ""}`}
          <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-150", open && "rotate-180")} />
        </button>
      ) : null}
    </section>
  );
}

function DutyRow({ duty: { match, role }, timezone, href, first = false }: { duty: Duty; timezone: string; href: string; first?: boolean }) {
  const date = new Date(match.matchDatetime!);
  const say = (options: Intl.DateTimeFormatOptions) => date.toLocaleString("fr-FR", { timeZone: timezone, ...options });
  return (
    <Link href={href} data-press className="row-link flex items-center gap-3.5 p-3 pr-4 sm:pr-5">
      <span aria-hidden className="type-numeric flex w-[54px] shrink-0 flex-col items-center rounded-[var(--radius-md)] bg-surface py-1.5 text-[13px] font-normal leading-tight text-muted">
        {say({ weekday: "short" })}
        <span className="text-[22px] font-semibold leading-none tracking-[-0.04em] text-foreground">{say({ day: "numeric" })}</span>
        {say({ month: "short" })}
      </span>
      <span className="text-reflow min-w-0 flex-1">
        {first ? <span className="block text-sm text-muted">Ta prochaine table</span> : null}
        <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">
          <span className="sr-only">{say({ weekday: "long", day: "numeric", month: "long" })}, </span>
          {TABLE_ROLE_LABELS[role]}, {say({ hour: "2-digit", minute: "2-digit" })}
        </span>
        <span className="block text-sm text-muted">
          {match.teamName ?? "Équipe"} {against(true, match.opponentName)}
        </span>
        <span className="block text-sm text-muted">{displayName(match.venueLabel) || "Lieu à confirmer"}</span>
      </span>
      <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
    </Link>
  );
}
