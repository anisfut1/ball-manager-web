import { AlertOctagon, AlertTriangle, Archive, CalendarX2, FileWarning, GitCompareArrows, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import type { IssueDto } from "@/lib/api/issues";
import { Fold } from "./Fold";
import { DismissIssueButton, PublishSheetButton, RestoreIssueButton } from "./IssueActions";
import { RelaunchEmarqueButton } from "./RelaunchEmarqueButton";

type RelatedMatch = IssueDto["relatedMatches"][number];

const GROUPS: { integration: IssueDto["integration"]; title: string; description: string; icon: ReactNode }[] = [
  { integration: "scheduling", title: "Planning", description: "Deux matchs qui se gênent (même salle, même créneau), une équipe qui joue deux fois le même jour, ou un match prévu dans un gymnase indisponible.", icon: <CalendarX2 aria-hidden className="size-4 text-danger" /> },
  { integration: "emarque", title: "Feuilles de match", description: "Feuille e-Marque à relire avant de publier les statistiques.", icon: <FileWarning aria-hidden className="size-4 text-warning" /> },
  { integration: "fbi_schedule", title: "Différences avec FBI", description: "FBI fait foi : vérifiez l'horaire ou la salle sur FBI.", icon: <GitCompareArrows aria-hidden className="size-4 text-info" /> },
];

function matchTitle(match: RelatedMatch): string {
  const team = match.teamName ?? "Équipe ?";
  const opponent = match.opponentName ?? "?";
  return match.isHome === false ? `${opponent} – ${team}` : `${team} – ${opponent}`;
}

function Coaches({ coaches }: { coaches: RelatedMatch["coaches"] }) {
  if (coaches.length === 0) return <p className="text-[13px] text-muted">Pas de coach renseigné</p>;
  return (
    <ul className="flex flex-col gap-1">
      {coaches.map((coach) => (
        <li key={coach.name} className="flex flex-wrap items-center gap-x-3 text-[13px] text-muted">
          {coach.name}
          {coach.phone ? (
            <a href={`tel:${coach.phone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-1 text-accent-text underline-offset-2 hover:underline">
              <Phone aria-hidden className="size-3" />
              {coach.phone}
            </a>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function SeverityBadge({ severity }: { severity: IssueDto["severity"] }) {
  return severity === "error" ? (
    <StatusBadge tone="danger" size="sm" icon={<AlertOctagon />}>
      À corriger
    </StatusBadge>
  ) : (
    <StatusBadge tone="warning" size="sm" icon={<AlertTriangle />}>
      À vérifier
    </StatusBadge>
  );
}

/** Totaux affichés en haut de la page. */
export function IssuesTotals({ issues }: { issues: readonly IssueDto[] }) {
  const errors = issues.filter((issue) => issue.severity === "error").length;
  return (
    <>
      <StatusBadge tone="danger" icon={<AlertOctagon />}>
        {errors} à corriger
      </StatusBadge>
      <StatusBadge tone="warning" icon={<AlertTriangle />}>
        {issues.length - errors} à vérifier
      </StatusBadge>
    </>
  );
}

function IssueCard({ issue, aside, children }: { issue: IssueDto; aside: ReactNode; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="text-reflow min-w-0 flex-1 basis-40">
          <h3 className="type-card flex flex-wrap items-center gap-2 text-foreground">
            {issue.title}
            <SeverityBadge severity={issue.severity} />
          </h3>
          <p className="type-meta mt-0.5">{issue.context}</p>
        </div>
        {aside}
      </div>
      {children}
    </Card>
  );
}

/** Une ligne par match. Le gymnase est déjà dans le titre, sauf si les matchs ne sont pas au même endroit. */
function MatchRows({ issue, clubSlug, timeZone }: { issue: IssueDto; clubSlug: string; timeZone: string }) {
  const showVenue = issue.type === "team_double_booking";
  // « Du 10 octobre au 21 octobre… » : le jour de chaque match n'est pas dans le titre.
  const severalDays = issue.type === "venue_closure_conflict" && issue.context.startsWith("Du ");
  return (
    <ul className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface">
      {issue.relatedMatches.map((match) => (
        <li key={match.matchId} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
          <p className="text-reflow flex min-w-0 flex-1 basis-56 flex-wrap items-baseline gap-x-3 text-sm">
            <span className="tabular-nums text-muted">
              {new Date(match.matchDatetime).toLocaleString("fr-FR", { timeZone, ...(severalDays ? { weekday: "short", day: "numeric" } : {}), hour: "2-digit", minute: "2-digit" })}
            </span>
            <span className="font-medium text-foreground">{matchTitle(match)}</span>
            <span className="text-[13px] text-muted">{[match.numero ? `n°${match.numero}` : null, showVenue ? match.venueLabel : null].filter(Boolean).join(" · ")}</span>
          </p>
          <Coaches coaches={match.coaches} />
          <ButtonLink href={`/c/${clubSlug}/matchs/${match.matchId}`} variant="secondary" size="sm" aria-label={`Ouvrir le match ${matchTitle(match)}`}>
            Ouvrir le match
          </ButtonLink>
        </li>
      ))}
    </ul>
  );
}

function SheetCard({ issue, clubId, clubSlug }: { issue: IssueDto; clubId: string; clubSlug: string }) {
  const toReview = issue.type === "emarque_needs_review";
  const blocking = issue.qualityWarnings.filter((warning) => warning.severity === "error");
  const others = issue.qualityWarnings.filter((warning) => warning.severity !== "error");
  const reasons = blocking.length > 0 ? blocking.map((warning) => warning.message) : [toReview ? "La feuille n'a pas passé les contrôles." : "La feuille n'a pas pu être lue."];
  return (
    <IssueCard issue={issue} aside={<Coaches coaches={issue.relatedMatches[0]?.coaches ?? []} />}>
      <ul className="flex flex-col gap-1.5 rounded-[var(--radius-md)] bg-danger-soft px-3 py-2.5 text-[13px] text-foreground">
        {reasons.map((reason, index) => (
          <li key={index}>{reason}</li>
        ))}
      </ul>
      {others.length > 0 ? (
        <ul className="type-meta flex flex-col gap-1 px-3">
          {others.map((warning, index) => (
            <li key={index}>{warning.message}</li>
          ))}
        </ul>
      ) : null}
      {issue.matchId ? (
        <div className="flex flex-wrap items-start gap-2">
          <ButtonLink href={`/c/${clubSlug}/matchs/${issue.matchId}?tab=emarque`} variant={toReview ? "primary" : "secondary"} size="sm">
            {toReview ? "Ouvrir et vérifier" : "Ouvrir le match"}
          </ButtonLink>
          {toReview ? <PublishSheetButton clubId={clubId} matchId={issue.matchId} title={issue.title} /> : <RelaunchEmarqueButton clubId={clubId} matchId={issue.matchId} />}
        </div>
      ) : null}
    </IssueCard>
  );
}

/** Onglet Anomalies : le planning d'abord (retour du club, 2026-10-19), puis les feuilles et les écarts FBI. */
export function IssuesGroups({ issues, dismissed, clubId, clubSlug, timeZone }: { issues: readonly IssueDto[]; dismissed: readonly IssueDto[]; clubId: string; clubSlug: string; timeZone: string }) {
  return (
    <div className="flex flex-col gap-8">
      {issues.length === 0 ? <Notice tone="success" title="Aucune anomalie, tout est en ordre" /> : null}
      {GROUPS.map((group) => {
        const list = issues.filter((issue) => issue.integration === group.integration);
        if (list.length === 0) return null;
        return (
          <section key={group.integration} className="flex flex-col gap-3">
            <h2 className="type-section flex items-center gap-2 text-foreground">
              {group.icon}
              {group.title}
              <span className="type-numeric text-sm text-muted">{list.length}</span>
            </h2>
            <p className="type-meta -mt-2">{group.description}</p>
            <ul className="flex flex-col gap-3">
              {list.map((issue) => (
                <li key={issue.key}>
                  {issue.integration === "emarque" ? (
                    <SheetCard issue={issue} clubId={clubId} clubSlug={clubSlug} />
                  ) : (
                    <IssueCard issue={issue} aside={<DismissIssueButton clubId={clubId} issueKey={issue.key} title={issue.title} />}>
                      {issue.relatedMatches.length > 0 ? <MatchRows issue={issue} clubSlug={clubSlug} timeZone={timeZone} /> : null}
                    </IssueCard>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {dismissed.length > 0 ? (
        <Fold icon={<Archive className="text-subtle" />} title="Retirées" count={dismissed.length} hint="Elles reviennent seules si la situation change">
          <ul className="divide-y divide-border">
            {dismissed.map((issue) => (
              <li key={issue.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
                <div className="text-reflow min-w-0 flex-1 basis-56">
                  <p className="text-sm font-medium text-foreground">{issue.title}</p>
                  <p className="type-meta">{issue.context}</p>
                </div>
                <RestoreIssueButton clubId={clubId} issueKey={issue.key} title={issue.title} />
              </li>
            ))}
          </ul>
        </Fold>
      ) : null}
    </div>
  );
}
