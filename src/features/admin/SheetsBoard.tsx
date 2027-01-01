"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, CloudOff, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterOptions } from "@/components/ui/FilterOptions";
import { RetryButton } from "@/components/ui/RetryButton";
import { EmptyState } from "@/components/ui/States";
import { MatchScore } from "@/features/matches/MatchScore";
import { MatchSheetsToCollect } from "@/features/match-sheets/MatchSheetsToCollect";
import type { EmarqueTrackingMatchDto } from "@/lib/api/emarqueTracking";
import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { PublishSheetButton } from "./IssueActions";
import { CoachCalls } from "./IssuesGroups";
import { RelaunchEmarqueButton } from "./RelaunchEmarqueButton";
import { groupTracking, lastCheck, matchMeta, matchTitle, nextCheck, readingInfo, reasons, unlinkedPlayers, type SheetToCheck } from "./stats-groups";

type View = "collect" | "check" | "all";
type Group = keyof ReturnType<typeof groupTracking>;

const VIEW_PARAM: Record<View, string | null> = { collect: null, check: "verifier", all: "toutes" };
const GROUPS: { key: Group; label: string; }[] = [
  { key: "toCheck", label: "À vérifier" },
  { key: "waiting", label: "En attente" },
  { key: "missing", label: "Sans feuille" },
  { key: "published", label: "Publiées" },
];

/**
 * Feuilles de match, réunies sur une page (plan 38) : celles à aller chercher dans FBI, celles que les contrôles ont
 * arrêtées, et l'état de chaque match joué. Une partie en panne (`null`) le dit, les autres restent utilisables.
 */
export function SheetsBoard({ clubId, clubSlug, toCollect, toCheck, tracking }: { clubId: string; clubSlug: string; toCollect: readonly MatchSheetToCollectDto[] | null; toCheck: readonly SheetToCheck[] | null; tracking: readonly EmarqueTrackingMatchDto[] | null }) {
  const [known, setKnown] = useState(toCollect);
  if (toCollect && toCollect !== known) setKnown(toCollect);
  const param = useSearchParams().get("vue");
  const view: View = param === "verifier" ? "check" : param === "toutes" ? "all" : "collect";
  const href = (matchId: string) => `/c/${clubSlug}/matchs/${matchId}?tab=emarque`;
  return (
    <div className="flex flex-col gap-6">
      <ChoiceSegments
        label="Feuilles affichées"
        value={view}
        onChange={(next) => rememberInUrl({ vue: VIEW_PARAM[next], etat: null })}
        className="md:w-[24rem]"
        items={[
          { value: "collect", label: "À récupérer" },
          { value: "check", label: "À vérifier" },
          { value: "all", label: "Toutes" },
        ]}
      />
      {/* Jamais retirée de la page : un envoi en cours et son bilan restent, même si la relecture échoue. */}
      <div hidden={view !== "collect"}>
        {toCollect ? null : <Unreadable what="Feuilles à récupérer indisponibles" />}
        {known ? <MatchSheetsToCollect clubId={clubId} clubSlug={clubSlug} matches={known} /> : null}
      </div>
      {view === "check" ? toCheck ? <ToCheck sheets={toCheck} clubId={clubId} href={href} /> : <Unreadable what="Feuilles à vérifier indisponibles" /> : null}
      {view === "all" ? tracking ? <All matches={tracking} clubId={clubId} href={href} /> : <Unreadable what="État des feuilles indisponible" /> : null}
    </div>
  );
}

function Unreadable({ what }: { what: string }) {
  return <EmptyState icon={<CloudOff />} compact title={what} description="Le reste de la page fonctionne." action={<RetryButton />} />;
}

function ToCheck({ sheets, clubId, href }: { sheets: readonly SheetToCheck[]; clubId: string; href: (matchId: string) => string }) {
  if (sheets.length === 0) return <EmptyState icon={<ShieldCheck />} title="Aucune feuille à vérifier" description="Une feuille arrive ici quand elle est illisible ou que ses chiffres ne concordent pas." />;
  return (
    <ul className="flex flex-col gap-3">
      {sheets.map((sheet) => (
        <li key={sheet.matchId} aria-label={sheet.title} className="surface-card @container p-5 sm:p-6">
          <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_260px] @3xl:gap-8">
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex items-start justify-between gap-4">
                <div className="text-reflow min-w-0">
                  <h2 className="text-[19px] font-semibold leading-snug tracking-[-0.03em] text-foreground">{sheet.title}</h2>
                  <p className="text-sm text-muted">{sheet.meta}</p>
                </div>
                {sheet.score ? <MatchScore home={sheet.score.home} away={sheet.score.away} className="shrink-0 text-lg" /> : null}
              </div>
              <div className="text-reflow rounded-[var(--radius-md)] bg-surface-sunken px-4 py-3 text-[15px] text-foreground">
                <p className="font-semibold">Ce qui ne va pas</p>
                <ul>
                  {sheet.reasons.map((reason, index) => (
                    <li key={index}>{reason}</li>
                  ))}
                </ul>
                {sheet.remarks.length ? (
                  <ul aria-label="Autres remarques" className="mt-2 text-sm text-muted">
                    {sheet.remarks.map((remark, index) => (
                      <li key={index}>{remark}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
              {sheet.coaches.length ? <CoachCalls coaches={sheet.coaches} /> : null}
              {sheet.notes.map((note) => (
                <p key={note} className="text-reflow text-sm text-muted">
                  {note}
                </p>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <ButtonLink href={href(sheet.matchId)} variant="primary" size="lg" aria-label={`Ouvrir et vérifier, ${sheet.title}`}>
                Ouvrir et vérifier
              </ButtonLink>
              <div className="flex flex-wrap gap-2 md:flex-col">
                {sheet.publishable ? <PublishSheetButton clubId={clubId} matchId={sheet.matchId} title={sheet.title} /> : null}
                <RelaunchEmarqueButton clubId={clubId} matchId={sheet.matchId} title={sheet.title} />
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const ALL = "";

function All({ matches, clubId, href }: { matches: readonly EmarqueTrackingMatchDto[]; clubId: string; href: (matchId: string) => string }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const groups = groupTracking(matches);
  const options = [{ value: ALL, label: "Toutes", count: matches.length }, ...GROUPS.filter((group) => groups[group.key].length > 0).map((group) => ({ value: group.key as string, label: group.label, count: groups[group.key].length }))];
  const filter = options.find((option) => option.value === (params.get("etat") ?? ALL)) ?? options[0]!;
  const shown = GROUPS.filter((group) => groups[group.key].length > 0 && (filter.value === ALL || filter.value === group.key));
  if (matches.length === 0) return <EmptyState icon={<ShieldCheck />} title="Aucun match joué cette saison" description="Les matchs apparaîtront ici dès qu'ils seront joués." />;
  return (
    <div className="flex flex-col gap-6">
      <FilterBar label={filter.label} resetHref={filter.value === ALL ? null : `${pathname}?vue=toutes`}>
        {(close) => (
          <FilterOptions
            label="État"
            value={filter.value}
            options={options}
            onDone={close}
            onChange={(value) => rememberInUrl({ etat: value || null })}
          />
        )}
      </FilterBar>
      {shown.map((group) => (
        <section key={group.key} aria-labelledby={`sheets-${group.key}`} className="flex flex-col gap-3">
          <header className="flex items-baseline justify-between gap-4 px-1">
            <h2 id={`sheets-${group.key}`} className="type-section text-foreground">
              {group.label}
            </h2>
            <span className="type-numeric text-sm text-muted">{groups[group.key].length}</span>
          </header>
          <ul className="surface-card divide-y divide-border px-5">
            {groups[group.key].map((match) => (
              <SheetLine key={match.matchId} match={match} group={group} clubId={clubId} href={href(match.matchId)} />
            ))}
          </ul>
        </section>
      ))}
      <details className="group px-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[15px] font-medium text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
          Comment ça marche
          <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <ol className="text-reflow flex max-w-prose list-decimal flex-col gap-1.5 pl-5 pt-2 text-[15px] leading-relaxed text-muted">
          <li>Le match passe « joué » sur la FFBB, vérifiée environ toutes les heures en journée.</li>
          <li>L&apos;ordinateur du club cherche la feuille sur FBI pendant 7 jours, une feuille par heure au plus.</li>
          <li>La feuille est lue, puis contrôlée : scores, points des joueurs, numéros de maillot. Si un contrôle échoue, rien n&apos;est publié et la feuille passe dans « À vérifier ».</li>
        </ol>
      </details>
    </div>
  );
}

/** Une ligne par match, qui s'ouvre sur les dates de lecture et « Relancer ». */
function SheetLine({ match, group, clubId, href }: { match: EmarqueTrackingMatchDto; group: (typeof GROUPS)[number]; clubId: string; href: string }) {
  const title = matchTitle(match);
  const unlinked = group.key === "published" ? unlinkedPlayers(match) : null;
  const status: ReactNode = group.key === "waiting" ? nextCheck(match) : group.key === "toCheck" ? reasons(match)[0] : unlinked;
  // Une lecture en cours ne se relance pas ; une feuille reçue et pas encore lue, si.
  const relaunch = match.state !== "processing";
  const details = [...(group.key === "toCheck" ? reasons(match) : []), lastCheck(match), readingInfo(match)].filter((line): line is string => Boolean(line));
  return (
    <li>
      <details className="group/line">
        <summary className="flex cursor-pointer list-none items-center gap-4 py-4 [&::-webkit-details-marker]:hidden">
          <span className="text-reflow grid min-w-0 flex-1 gap-y-0.5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:items-center md:gap-x-6">
            <span className="min-w-0">
              <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{title}</span>
              <span className="block text-sm text-muted">{matchMeta(match)}</span>
            </span>
            {status ? <span className="text-sm text-muted">{unlinked ? <StatusBadge tone="warning" size="sm">{unlinked}</StatusBadge> : status}</span> : null}
          </span>
          {match.scoreHome !== null && match.scoreAway !== null ? <MatchScore home={match.scoreHome} away={match.scoreAway} className="shrink-0 text-lg" /> : null}
          <ChevronDown aria-hidden className="size-[18px] shrink-0 text-subtle transition-transform group-open/line:rotate-180" />
        </summary>
        <div className="flex flex-col gap-3 pb-5">
          {details.length ? (
            <ul className="text-reflow text-[15px] text-muted">
              {details.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={href} aria-label={`Ouvrir le match ${title}`}>
              Ouvrir le match
            </ButtonLink>
<<<<<<< HEAD
            {relaunch ? <RelaunchEmarqueButton clubId={clubId} matchId={match.matchId} title={title} published={group.key === "published"} /> : null}
=======
            {relaunch ? <RelaunchEmarqueButton clubId={clubId} matchId={match.matchId} title={title} /> : null}
>>>>>>> 454185d3c01570ce25452d241ed7be2e2167ebb0
          </div>
        </div>
      </details>
    </li>
  );
}
