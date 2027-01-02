import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StatusBadge, type BadgeTone } from "@/components/ui/Badge";
import { expectedCount, responseRate } from "./format";

/** Un sondage dans une liste, le même pour le club et les coachs : titre, état, question, pour qui, avancement, échéance. */
export function PollCard({ href, heading, sub, audience, state, end, answers }: { href: string; heading: string; sub: string | null; audience: string; state: { label: string; tone: BadgeTone }; end: string; /** `null` : brouillon, personne n'a pu répondre. */ answers: { answered: number; noResponse: number } | null }) {
  return (
    <Link href={href} data-press className="row-link block px-5 py-[18px] transition-colors duration-[var(--duration-base)] hover:bg-surface-hover focus-visible:-outline-offset-2">
      <span className="flex items-start justify-between gap-3">
        <span className="text-reflow min-w-0 text-[17px] font-semibold leading-snug tracking-[-0.025em] text-foreground">{heading}</span>
        <StatusBadge size="sm" tone={state.tone}>
          {state.label}
        </StatusBadge>
      </span>
      {sub ? <span className="text-reflow mt-0.5 block text-sm text-muted">{sub}</span> : null}
      {audience ? <span className="text-reflow mt-0.5 block text-sm text-muted">{audience}</span> : null}
      {answers ? (
        <span aria-hidden className="mt-3.5 block h-1.5 overflow-hidden rounded-full bg-surface-sunken">
          <span className="block h-full rounded-full bg-foreground" style={{ width: `${responseRate(answers.answered, answers.noResponse)}%` }} />
        </span>
      ) : null}
      <span className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-foreground">
        {answers ? (
          <span className="type-numeric">
            <b className="font-semibold">{answers.answered}</b> réponse{answers.answered > 1 ? "s" : ""} sur {expectedCount(answers.answered, answers.noResponse)}
          </span>
        ) : (
          <span className="text-muted">Pas encore envoyé</span>
        )}
        <span className="inline-flex items-center gap-1 text-muted">
          {end}
          <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
        </span>
      </span>
    </Link>
  );
}
