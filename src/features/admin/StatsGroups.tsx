import { AlertOctagon, CheckCircle2, ChevronDown, Clock3, FileX2, HelpCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import type { EmarqueTrackingMatchDto } from "@/lib/api/emarqueTracking";
import { RelaunchEmarqueButton } from "./RelaunchEmarqueButton";
import { groupTracking, lastCheck, matchMeta, matchTitle, nextCheck, reasons, unlinkedPlayers } from "./stats-groups";

function Group({ icon, title, count, open = false, children }: { icon: ReactNode; title: string; count?: number; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group surface-card overflow-hidden [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5">
        <span aria-hidden className="inline-flex [&_svg]:size-4">
          {icon}
        </span>
        <span className="type-card text-foreground">{title}</span>
        {count !== undefined ? <span className="type-numeric text-sm text-muted">{count}</span> : null}
        <ChevronDown aria-hidden className="ml-auto size-4 shrink-0 text-subtle transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <div className="border-t border-border">{children}</div>
    </details>
  );
}

function MatchRow({ match, href, status, note, action }: { match: EmarqueTrackingMatchDto; href: string; status?: ReactNode; note?: string | null; action?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
      <div className="text-reflow min-w-0 flex-1 basis-56">
        <Link href={href} className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
          {matchTitle(match)}
        </Link>
        <p className="type-meta">{matchMeta(match)}</p>
        {note ? <p className="type-meta">{note}</p> : null}
      </div>
      {status ? <p className="text-[13px] text-muted">{status}</p> : null}
      {action}
    </li>
  );
}

const list = "divide-y divide-border";

/** Onglet Stats : ce qui demande une action d'abord, le reste sur une ligne par match. */
export function StatsGroups({ matches, clubId, clubSlug }: { matches: readonly EmarqueTrackingMatchDto[]; clubId: string; clubSlug: string }) {
  const { toCheck, waiting, missing, published } = groupTracking(matches);
  const href = (match: EmarqueTrackingMatchDto) => `/c/${clubSlug}/matchs/${match.matchId}?tab=emarque`;

  return (
    <div className="flex flex-col gap-6">
      {toCheck.length === 0 ? (
        <Notice tone="success" title="Rien à vérifier, tout est à jour" />
      ) : (
        <section className="flex flex-col gap-3">
          <h2 className="type-section flex items-center gap-2 text-foreground">
            <AlertOctagon aria-hidden className="size-4 text-danger" />
            À vérifier
            <span className="type-numeric text-sm text-muted">{toCheck.length}</span>
          </h2>
          <ul className="flex flex-col gap-3">
            {toCheck.map((match) => {
              const check = lastCheck(match);
              return (
                <li key={match.matchId}>
                  <Card className="flex flex-col gap-3">
                    <div className="text-reflow">
                      <h3 className="type-card text-foreground">{matchTitle(match)}</h3>
                      <p className="type-meta mt-0.5">{matchMeta(match)}</p>
                      {check ? <p className="type-meta">{check}</p> : null}
                    </div>
                    <ul className="flex flex-col gap-1.5 rounded-[var(--radius-md)] bg-danger-soft px-3 py-2.5 text-[13px] text-foreground">
                      {reasons(match).map((reason, index) => (
                        <li key={index}>{reason}</li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap items-start gap-3">
                      <ButtonLink href={href(match)} variant="primary" size="sm">
                        Vérifier le match
                      </ButtonLink>
                      <RelaunchEmarqueButton clubId={clubId} matchId={match.matchId} />
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-3">
        {waiting.length > 0 ? (
          <Group open icon={<Clock3 className="text-info" />} title="En attente" count={waiting.length}>
            <ul className={list}>
              {waiting.map((match) => (
                <MatchRow
                  key={match.matchId}
                  match={match}
                  href={href(match)}
                  note={lastCheck(match)}
                  status={nextCheck(match)}
                  action={match.state === "waiting" ? <RelaunchEmarqueButton clubId={clubId} matchId={match.matchId} /> : undefined}
                />
              ))}
            </ul>
          </Group>
        ) : null}
        {missing.length > 0 ? (
          <Group icon={<FileX2 className="text-warning" />} title="Sans feuille" count={missing.length}>
            <ul className={list}>
              {missing.map((match) => (
                <MatchRow key={match.matchId} match={match} href={href(match)} note={lastCheck(match)} action={<RelaunchEmarqueButton clubId={clubId} matchId={match.matchId} />} />
              ))}
            </ul>
          </Group>
        ) : null}
        {published.length > 0 ? (
          <Group icon={<CheckCircle2 className="text-success" />} title="Publiées" count={published.length}>
            <ul className={list}>
              {published.map((match) => {
                const unlinked = unlinkedPlayers(match);
                return (
                  <MatchRow
                    key={match.matchId}
                    match={match}
                    href={href(match)}
                    status={unlinked ? <span className="text-warning">{unlinked}</span> : null}
                    action={<RelaunchEmarqueButton clubId={clubId} matchId={match.matchId} />}
                  />
                );
              })}
            </ul>
          </Group>
        ) : null}
        <Group icon={<HelpCircle className="text-subtle" />} title="Comment ça marche">
          <ol className="flex list-decimal flex-col gap-1.5 px-5 py-4 pl-9 text-sm leading-relaxed text-muted">
            <li>Le match passe « joué » sur la FFBB, vérifiée environ toutes les heures en journée.</li>
            <li>L&apos;ordinateur du club cherche la feuille sur FBI pendant 7 jours, une feuille par heure au plus.</li>
            <li>La feuille est lue, puis contrôlée : scores, points des joueurs, numéros de maillot. Si un contrôle échoue, rien n&apos;est publié et le match passe « À vérifier ».</li>
          </ol>
        </Group>
      </div>
    </div>
  );
}
