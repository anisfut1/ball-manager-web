"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Vote } from "lucide-react";
import type { PollDto, PollScope } from "@/lib/api/polls";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { cn } from "@/components/ui/cn";
import { displayStatus, expectedCount, formatDateTime, pollHeading, responseRate } from "./format";

const endOf = (poll: PollDto) => poll.closedAt ?? poll.closesAt;

/** Sondages du club et des équipes, rangés par état : ce qui se termine le plus tôt d'abord, les terminés repliés. */
export function PollList({ polls, scope, clubSlug, timezone }: { polls: PollDto[]; scope: PollScope | null; clubSlug: string; timezone: string }) {
  if (polls.length === 0) {
    return scope === "team" ? (
      <EmptyState icon={<Vote />} title="Aucun sondage d'équipe" description="Les coachs créent les sondages d'équipe depuis l'app ou le site. Ils apparaîtront ici dès leur envoi." />
    ) : (
      <EmptyState
        icon={<Vote />}
        title={scope === "club" ? "Aucun sondage du club" : "Aucun sondage"}
        description="Posez une question à tous les licenciés, à des catégories ou au staff, puis suivez les réponses."
        action={
          <ButtonLink href={`/c/${clubSlug}/sondages/nouveau`} variant="primary">
            Créer un sondage
          </ButtonLink>
        }
      />
    );
  }
  const of = (status: ReturnType<typeof displayStatus>) => polls.filter((p) => displayStatus(p) === status);
  const open = of("open").sort((a, b) => Date.parse(a.closesAt) - Date.parse(b.closesAt));
  const drafts = of("draft").sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const closed = of("closed").sort((a, b) => Date.parse(endOf(b)) - Date.parse(endOf(a)));
  const rows = (list: PollDto[]) => list.map((poll) => <PollRow key={poll.id} poll={poll} clubSlug={clubSlug} timezone={timezone} />);

  return (
    <div className="flex flex-col gap-6">
      {open.length ? <Group title="En cours" count={open.length}>{rows(open)}</Group> : null}
      {drafts.length ? <Group title="Brouillons" count={drafts.length}>{rows(drafts)}</Group> : null}
      {closed.length ? <ClosedGroup count={closed.length} startOpen={open.length + drafts.length === 0}>{rows(closed)}</ClosedGroup> : null}
    </div>
  );
}

function Title({ title, count }: { title: string; count: number }) {
  return (
    <>
      {title} <span className="type-numeric font-normal text-muted">{count}</span>
    </>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="type-section text-foreground">
        <Title title={title} count={count} />
      </h2>
      <ul className="surface-card divide-y divide-border overflow-hidden">{children}</ul>
    </section>
  );
}

function ClosedGroup({ count, startOpen, children }: { count: number; startOpen: boolean; children: React.ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(startOpen);
  return (
    <section aria-label="Terminés" className="surface-card overflow-hidden">
      <h2>
        <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)} className="focus-ring type-section flex min-h-14 w-full items-center justify-between gap-3 px-4 text-left text-foreground transition-colors hover:bg-surface-hover sm:px-5">
          <span>
            <Title title="Terminés" count={count} />
          </span>
          <ChevronDown aria-hidden strokeWidth={1.5} className={cn("size-5 shrink-0 text-subtle transition-transform duration-150", open && "rotate-180")} />
        </button>
      </h2>
      {open ? (
        <ul id={id} className="divide-y divide-border border-t border-border">
          {children}
        </ul>
      ) : null}
    </section>
  );
}

function PollRow({ poll, clubSlug, timezone }: { poll: PollDto; clubSlug: string; timezone: string }) {
  const status = displayStatus(poll);
  const { heading, sub } = pollHeading(poll);
  const answered = poll.answered ?? 0;
  const noResponse = poll.noResponse ?? 0;
  const rate = responseRate(answered, noResponse);
  const target = poll.scope === "team" ? (poll.teams?.map((t) => t.name).join(", ") || "Équipe") : "Club";
  const end = formatDateTime(status === "closed" ? endOf(poll) : poll.closesAt, timezone);
  return (
    <li>
      <Link href={`/c/${clubSlug}/sondages/${poll.id}`} className="flex items-center gap-4 px-4 py-3.5 transition-colors duration-[var(--duration-base)] hover:bg-surface-hover sm:px-5">
        <span className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="type-card text-reflow text-foreground">{heading}</span>
              <StatusBadge size="sm" tone={poll.scope === "team" ? "info" : "neutral"}>
                {target}
              </StatusBadge>
            </span>
            {sub ? <span className="text-reflow mt-0.5 block text-sm text-muted">{sub}</span> : null}
            <span className="type-meta mt-0.5 block">
              {status === "draft" ? "Fin prévue le" : status === "open" ? "Jusqu'au" : "Terminé le"} {end}
            </span>
          </span>
          {status === "draft" ? null : (
            <span className="flex items-center gap-3 sm:w-64">
              <span aria-hidden className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-surface-muted">
                <span className="block h-full rounded-full bg-chart-1" style={{ width: `${rate}%` }} />
              </span>
              <span className="type-meta whitespace-nowrap">
                <span className="font-medium text-foreground">
                  {answered} / {expectedCount(answered, noResponse)}
                </span>{" "}
                attendus · {rate} %
              </span>
            </span>
          )}
        </span>
        <ChevronRight aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-subtle" />
      </Link>
    </li>
  );
}
