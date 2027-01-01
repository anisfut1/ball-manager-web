"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight, FileText, Phone, ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { SectionHeader } from "@/components/ui/PageHeader";
import { RetryButton } from "@/components/ui/RetryButton";
import { EmptyState } from "@/components/ui/States";
import type { IssueDto } from "@/lib/api/issues";
import { against } from "@/lib/ui/against";
import { displayName } from "@/lib/ui/display-name";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { issueText } from "./issue-text";
import { DismissIssueButton, RestoreIssueButton } from "./IssueActions";

type RelatedMatch = IssueDto["relatedMatches"][number];

const GROUPS: { integration: IssueDto["integration"]; title: string; description: string }[] = [
  { integration: "scheduling", title: "Planning", description: "Deux matchs qui se gênent, une équipe qui joue deux fois le même jour, ou un gymnase indisponible" },
  { integration: "fbi_schedule", title: "Différences avec FBI", description: "FBI fait foi : vérifiez l'horaire ou la salle sur FBI" },
];

const matchTitle = (match: RelatedMatch): string => `${match.teamName ?? "Équipe inconnue"} ${against(match.isHome, match.opponentName)}`;

/** Appeler le coach d'un geste ; le numéro se lit aussi sur ordinateur, où l'on n'appelle pas. */
export function CoachCalls({ coaches }: { coaches: RelatedMatch["coaches"] }) {
  if (coaches.length === 0) return <p className="text-sm text-muted">Pas de coach renseigné</p>;
  return (
    <ul className="flex flex-wrap gap-x-5">
      {coaches.map((coach) => (
        <li key={coach.name}>
          {coach.phone ? (
            <a href={`tel:${coach.phone.replace(/\s+/g, "")}`} className="inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-foreground underline-offset-4 hover:underline">
              <Phone aria-hidden strokeWidth={1.8} className="size-4 shrink-0" />
              Appeler {coach.name}
              <span className="type-numeric font-normal text-muted max-md:sr-only">{coach.phone}</span>
            </a>
          ) : (
            <span className="inline-flex min-h-11 items-center text-sm text-muted">{coach.name}, sans numéro</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function IssueCard({ issue, clubId, clubSlug, timeZone }: { issue: IssueDto; clubId: string; clubSlug: string; timeZone: string }) {
  // Le gymnase est déjà dans le titre, sauf si les matchs ne sont pas au même endroit.
  const { title, detail } = issueText(issue);
  const showVenue = issue.type === "team_double_booking";
  // « Du 10 octobre au 21 octobre… » : le jour de chaque match n'est pas dans le titre.
  const severalDays = issue.type === "venue_closure_conflict" && issue.context.startsWith("Du ");
  return (
    <article aria-label={title} className="surface-card flex flex-col gap-3 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="text-reflow min-w-0 flex-1 basis-52">
          <h3 className="text-[17px] font-semibold leading-snug tracking-[-0.02em] text-foreground">{title}</h3>
          <p className="text-sm text-muted">{detail}</p>
        </div>
        <StatusBadge tone={issue.severity === "error" ? "danger" : "warning"} size="sm">
          {issue.severity === "error" ? "À corriger" : "À vérifier"}
        </StatusBadge>
      </div>
      {issue.relatedMatches.length > 0 ? (
        <ul className="divide-y divide-border">
          {issue.relatedMatches.map((match) => (
            <li key={match.matchId} className="py-2.5">
              <Link href={`/c/${clubSlug}/matchs/${match.matchId}`} className="row-link flex min-h-11 items-center gap-4" aria-label={`Ouvrir le match ${matchTitle(match)}`}>
                <span className="type-numeric shrink-0 text-base font-semibold text-foreground">
                  {new Date(match.matchDatetime).toLocaleString("fr-FR", { timeZone, ...(severalDays ? { weekday: "short", day: "numeric" } : {}), hour: "2-digit", minute: "2-digit" })}
                </span>
                <span className="text-reflow min-w-0 flex-1">
                  <span className="block text-base font-medium text-foreground">{matchTitle(match)}</span>
                  <span className="block text-sm text-muted">{[match.numero ? `Rencontre ${match.numero}` : null, showVenue ? displayName(match.venueLabel) : null].filter(Boolean).join(", ")}</span>
                </span>
                <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-[18px] shrink-0 text-subtle" />
              </Link>
              <CoachCalls coaches={match.coaches} />
            </li>
          ))}
        </ul>
      ) : null}
      <DismissIssueButton clubId={clubId} issueKey={issue.key} title={title} />
    </article>
  );
}

/** Anomalies : le planning d'abord (retour du club, 2026-10-19), puis les écarts avec FBI. Les feuilles ont leur page. */
export function IssuesGroups({ issues, dismissed, sheetsToCheck, clubId, clubSlug, timeZone }: { issues: readonly IssueDto[]; dismissed: readonly IssueDto[]; /** Feuilles de match à vérifier : rappelées ici, traitées dans Feuilles. `null` : panne. */ sheetsToCheck: number | null; clubId: string; clubSlug: string; timeZone: string }) {
  const removed = useSearchParams().get("vue") === "retirees";
  return (
    <div className="flex flex-col gap-6">
      <ChoiceSegments
        label="Anomalies affichées"
        value={removed ? "removed" : "open"}
        onChange={(next) => rememberInUrl({ vue: next === "removed" ? "retirees" : null })}
        className="md:w-[17rem]"
        items={[
          { value: "open", label: "À traiter" },
          { value: "removed", label: "Retirées" },
        ]}
      />
      {removed ? (
        dismissed.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title="Aucune anomalie retirée" description="Une anomalie retirée attend ici. Elle revient seule si la situation change." />
        ) : (
          <section aria-label="Anomalies retirées" className="flex flex-col gap-3">
            <p className="px-1 text-[15px] text-muted">{`${dismissed.length} anomalie${dismissed.length > 1 ? "s retirées. Elles reviennent seules" : " retirée. Elle revient seule"} si la situation change.`}</p>
            <ul className="surface-card divide-y divide-border px-5">
              {dismissed.map((issue) => (
                <li key={issue.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
                  <div className="text-reflow min-w-0 flex-1 basis-52">
                    <p className="text-base font-medium text-foreground">{issueText(issue).title}</p>
                    <p className="text-sm text-muted">{issueText(issue).detail}</p>
                  </div>
                  <RestoreIssueButton clubId={clubId} issueKey={issue.key} title={issue.title} />
                </li>
              ))}
            </ul>
          </section>
        )
      ) : (
        <>
          {issues.length === 0 ? <EmptyState icon={<ShieldCheck />} title="Aucune anomalie" description="Aucun match ne se gêne, et rien ne diffère de FBI." compact={sheetsToCheck !== 0} /> : null}
          {GROUPS.map((group) => {
            const list = issues.filter((issue) => issue.integration === group.integration);
            if (list.length === 0) return null;
            return (
              <section key={group.integration} aria-labelledby={`issues-${group.integration}`} className="flex flex-col gap-3">
                <SectionHeader id={`issues-${group.integration}`} title={group.title} description={group.description} className="px-1" action={<span className="type-numeric text-sm text-muted">{list.length}</span>} />
                {list.map((issue) => (
                  <IssueCard key={issue.key} issue={issue} clubId={clubId} clubSlug={clubSlug} timeZone={timeZone} />
                ))}
              </section>
            );
          })}
          {sheetsToCheck === null ? (
            <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-5">
              <p className="text-base text-muted">Feuilles à vérifier indisponibles</p>
              <RetryButton />
            </div>
          ) : sheetsToCheck > 0 ? (
            <Link href={`/c/${clubSlug}/admin/feuilles?vue=verifier`} className="row-link surface-card flex items-center gap-4 p-5">
              <FileText aria-hidden strokeWidth={1.8} className="size-5 shrink-0 text-foreground" />
              <span className="text-reflow min-w-0 flex-1">
                <span className="block text-base font-semibold text-foreground">{`${sheetsToCheck} feuille${sheetsToCheck > 1 ? "s" : ""} de match à vérifier`}</span>
                <span className="block text-sm text-muted">{sheetsToCheck > 1 ? "Elles sont dans Feuilles" : "Elle est dans Feuilles"}</span>
              </span>
              <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-[18px] shrink-0 text-subtle" />
            </Link>
          ) : null}
        </>
      )}
    </div>
  );
}
