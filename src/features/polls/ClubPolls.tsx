"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { CloudOff, Plus, Vote } from "lucide-react";
import type { PollDto, PollScope } from "@/lib/api/polls";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterOptions } from "@/components/ui/FilterOptions";
import { RetryButton } from "@/components/ui/RetryButton";
import { EmptyState } from "@/components/ui/States";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { audienceLabel, displayStatus, formatDateTime, formatDay, pollHeading, STATUS_LABELS, STATUS_TONES, untilLabel, type PollDisplayStatus } from "./format";
import { PollCard } from "./PollCard";

const ALL = "";
const VIEW_PARAM: Record<PollDisplayStatus, string | null> = { open: null, draft: "brouillons", closed: "termines" };
const EMPTY: Record<PollDisplayStatus, string> = { open: "Aucun sondage en cours", draft: "Aucun brouillon", closed: "Aucun sondage terminé" };
const endOf = (poll: PollDto) => Date.parse(poll.closedAt ?? poll.closesAt);

/** Dans une liste : qui a reçu le sondage. */
function audienceOfPoll(poll: PollDto): string {
  if (poll.scope === "team") return poll.teams?.map((t) => t.name).join(", ") || "Sondage d'équipe";
  return audienceLabel(poll.audience, poll.teams?.map((t) => t.name));
}

/**
 * Sondages du club et ceux des coachs (plan 38) : en cours, brouillons, terminés, et un filtre. La fin la plus proche
 * d'abord. `incomplete` : une des deux listes n'a pas pu être lue.
 */
export function ClubPolls({ polls, clubSlug, timezone, incomplete = false }: { polls: readonly PollDto[]; clubSlug: string; timezone: string; incomplete?: boolean }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const asked = params.get("vue");
  const drafts = polls.some((poll) => displayStatus(poll) === "draft");
  const view: PollDisplayStatus = asked === "termines" ? "closed" : asked === "brouillons" && drafts ? "draft" : "open";
  const scopeParam = params.get("scope");
  const scope: PollScope | typeof ALL = scopeParam === "club" || scopeParam === "team" ? scopeParam : ALL;
  const add = (
    <ButtonLink href={`/c/${clubSlug}/sondages/nouveau`} variant="primary" className="max-md:size-[50px] max-md:p-0 md:ml-auto" icon={<Plus />}>
      <span className="max-md:sr-only">Nouveau sondage</span>
    </ButtonLink>
  );

  const ofView = polls.filter((poll) => displayStatus(poll) === view);
  const options = [
    { value: ALL, label: "Tous les sondages", count: ofView.length },
    { value: "club", label: "Du club", count: ofView.filter((p) => p.scope === "club").length },
    { value: "team", label: "Des équipes", count: ofView.filter((p) => p.scope === "team").length },
  ] as const;
  const shown = ofView
    .filter((poll) => scope === ALL || poll.scope === scope)
    .sort((a, b) => (view === "open" ? Date.parse(a.closesAt) - Date.parse(b.closesAt) : view === "draft" ? Date.parse(b.createdAt) - Date.parse(a.createdAt) : endOf(b) - endOf(a)));

  return (
    <div className="flex flex-col gap-5">
      {incomplete ? <EmptyState compact icon={<CloudOff />} title={polls.length ? "Une partie des sondages est indisponible" : "Sondages indisponibles"} description="Réessayez dans un instant." action={<RetryButton />} /> : null}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <ChoiceSegments
          label="Vue"
          value={view}
          onChange={(next) => rememberInUrl({ vue: VIEW_PARAM[next] })}
          className={drafts ? "md:w-[22rem]" : "md:w-[17rem]"}
          items={[{ value: "open", label: "En cours" }, ...(drafts ? [{ value: "draft" as const, label: "Brouillons" }] : []), { value: "closed", label: "Terminés" }]}
        />
        <div className="min-w-0 md:flex-1">
          <FilterBar label={options.find((option) => option.value === scope)!.label} resetHref={scope === ALL ? null : `${pathname}${VIEW_PARAM[view] ? `?vue=${VIEW_PARAM[view]}` : ""}`} add={add}>
            {(close) => <FilterOptions label="Sondages" value={scope} options={options} onDone={close} onChange={(value) => rememberInUrl({ scope: value || null })} />}
          </FilterBar>
        </div>
      </div>

      {shown.length > 0 ? (
        <ul aria-label={view === "open" ? "Sondages en cours" : view === "draft" ? "Brouillons" : "Sondages terminés"} className="grid items-start gap-3 lg:grid-cols-2">
          {shown.map((poll) => (
            <li key={poll.id} className="surface-card overflow-hidden">
              <PollCard
                href={`/c/${clubSlug}/sondages/${poll.id}`}
                {...pollHeading(poll)}
                audience={audienceOfPoll(poll)}
                state={{ label: STATUS_LABELS[view], tone: STATUS_TONES[view] }}
                end={view === "open" ? untilLabel(poll.closesAt, timezone) : view === "draft" ? `Fin prévue le ${formatDateTime(poll.closesAt, timezone)}` : `Clos le ${formatDay(poll.closedAt ?? poll.closesAt, timezone)}`}
                answers={view === "draft" ? null : { answered: poll.answered ?? 0, noResponse: poll.noResponse ?? 0 }}
              />
            </li>
          ))}
        </ul>
      ) : incomplete ? null : (
        <EmptyState
          icon={<Vote />}
          title={scope === "team" && view === "open" ? "Aucun sondage d'équipe en cours" : EMPTY[view]}
          description={scope === "team" ? "Les coachs les créent depuis l'application ou le site. Ils apparaissent ici dès leur envoi." : "Posez une question à tout le club, à des catégories ou à des équipes, puis suivez les réponses."}
          action={scope !== ALL && ofView.length > 0 ? <Button onClick={() => rememberInUrl({ scope: null })}>Tout afficher</Button> : null}
        />
      )}
    </div>
  );
}
