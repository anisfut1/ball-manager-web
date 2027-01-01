"use client";

import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Bell, ChevronDown, Lock, RotateCcw, Trash2, Users, Vote } from "lucide-react";
import { publicTeamPolls, type PollResultsDto, type TeamPollSummaryDto } from "@/lib/api/polls";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { BackButton, PageHeader, SectionHeader } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { formatDateTime, percent, plural, pollHeading, untilLabel } from "@/features/polls/format";
import { canReopen } from "@/features/polls/reopen";
import { RemindButton } from "@/features/polls/RemindButton";
import { ResultsVisibilitySwitch } from "@/features/polls/ResultsVisibilitySwitch";
import { ReminderEntries } from "@/features/polls/ReminderHistory";
import { ReopenPollAction } from "@/features/polls/ReopenPollAction";
import { ApiError } from "@/lib/api/errors";
import { CountsRow } from "@/features/team-life/CountsRow";
import { CoachGate } from "./CoachGate";
import { teamPollError, teamRemindError } from "./errors";
import { teamPollsHref } from "./model";
import { TeamPollRecipients } from "./TeamPollRecipients";

/** Réponses d'un sondage d'équipe : chiffres, résultats, personnes, relance, clore, rouvrir, supprimer. */
export function TeamPollResultsApp({ clubSlug, pollId, timezone, justSent }: { clubSlug: string; pollId: string; timezone: string; justSent: boolean }) {
  return <CoachGate clubSlug={clubSlug}>{({ tokens }) => <Loaded clubSlug={clubSlug} pollId={pollId} timezone={timezone} justSent={justSent} tokens={tokens} />}</CoachGate>;
}

type State = { kind: "loading" } | { kind: "missing" } | { kind: "failed"; message: string } | { kind: "ready"; results: PollResultsDto; summary: TeamPollSummaryDto | null };

function Loaded({ clubSlug, pollId, timezone, justSent, tokens }: { clubSlug: string; pollId: string; timezone: string; justSent: boolean; tokens: string[] }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    // La question et les équipes ne sont que dans la liste : sans elle (panne, clos depuis plus de 30 jours), les résultats suffisent.
    Promise.all([publicTeamPolls.results(clubSlug, tokens, pollId), publicTeamPolls.list(clubSlug, tokens).catch(() => null)]).then(
      ([results, list]) => !cancelled && setState((previous) => ({ kind: "ready", results, summary: list?.find((p) => p.id === pollId) ?? (previous.kind === "ready" ? previous.summary : null) })),
      (error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.isNotFound) setState({ kind: "missing" });
        else setState({ kind: "failed", message: teamPollError(error, "Les réponses n'ont pas pu être chargées.") });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [clubSlug, tokens, pollId, version]);

  // `version` fait partie de la fonction : après une relance ou une clôture, la liste des personnes est relue.
  const loadRecipients = useMemo(() => {
    void version;
    return (params: { status: string; cursor?: string }) => publicTeamPolls.recipients(clubSlug, tokens, pollId, params);
  }, [clubSlug, tokens, pollId, version]);

  const back = { href: teamPollsHref(clubSlug), label: "Sondages" };
  if (state.kind === "loading") return <ListSkeleton rows={5} />;
  if (state.kind === "missing" || state.kind === "failed") {
    return (
      <div className="flex flex-col gap-6">
        <BackButton href={back.href} label={back.label} />
        {state.kind === "missing" ? (
          <EmptyState icon={<Vote />} title="Sondage introuvable" description="Il a peut-être été supprimé." action={<ButtonLink href={back.href}>Voir mes sondages</ButtonLink>} />
        ) : (
          <ErrorState
            title="Réponses indisponibles"
            description={state.message}
            action={
              <Button
                onClick={() => {
                  setState({ kind: "loading" });
                  reload();
                }}
              >
                Réessayer
              </Button>
            }
          />
        )}
      </div>
    );
  }

  const { results, summary } = state;
  const { totals } = results;
  const { heading, sub } = summary ? pollHeading(summary) : { heading: results.title?.trim() || "Sondage d'équipe", sub: null };
  const until = untilLabel(results.closesAt, timezone);
  const end = results.open ? `Ouvert ${until.charAt(0).toLowerCase()}${until.slice(1)}` : `Clos le ${formatDateTime(summary?.closedAt ?? results.closesAt, timezone)}`;
  const sent = results.reminders.used;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={back}
        title={heading}
        description={sub ?? undefined}
        meta={
          <>
            <StatusBadge tone={results.open ? "success" : "neutral"}>{results.open ? "Ouvert" : "Clos"}</StatusBadge>
            {summary?.teams.length ? <span className="text-sm text-muted">{summary.teams.map((t) => t.name).join(", ")}</span> : null}
          </>
        }
      />
      {justSent ? (
        <Notice tone="success" live>
          Envoyé à {plural(totals.targeted, "personne")}, dont {plural(totals.reachable, "joignable")}.
        </Notice>
      ) : null}

      <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-label="Réponses reçues" className="surface-card flex flex-col gap-[18px] p-5">
            <CountsRow
              items={[
                { value: totals.answered, label: totals.answered > 1 ? "réponses" : "réponse" },
                { value: totals.noResponse, label: "sans réponse" },
                { value: totals.unreachableNoResponse, label: totals.unreachableNoResponse > 1 ? "non joignables" : "non joignable" },
              ]}
            />
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border pt-4">
              <div className="text-reflow min-w-0 flex-1 basis-40">
                <p className="text-base font-semibold tracking-[-0.02em] text-foreground">{end}</p>
                {results.nextAutoReminderAt ? <p className="text-sm text-muted">Relance automatique le {formatDateTime(results.nextAutoReminderAt, timezone)}</p> : null}
              </div>
              {results.open && totals.noResponse > 0 ? (
                <RemindButton
                  client={{ remind: (id, body) => publicTeamPolls.remind(clubSlug, tokens, id, body) }}
                  pollId={pollId}
                  quota={results.reminders}
                  timezone={timezone}
                  count={totals.noResponse}
                  label="Relancer"
                  reasonBelow
                  onReminded={reload}
                  describeError={teamRemindError}
                />
              ) : null}
            </div>
          </section>

          <section aria-labelledby="bars-title" className="surface-card flex flex-col gap-4 p-5">
            <SectionHeader id="bars-title" title="Résultats" description={results.answerType === "multiple" ? "Part des personnes qui ont répondu. Plusieurs choix possibles" : undefined} />
            {results.answerType === "text" ? <p className="text-[15px] text-muted">Réponses libres : elles se lisent dans « Qui a répondu quoi ».</p> : <Bars options={results.options} answered={totals.answered} />}
            <div className="border-t border-border pt-2">
              <ResultsVisibilitySwitch
                bare
                value={results.resultsVisibility}
                label="Montrer les résultats aux joueurs"
                failure="Le réglage n'a pas été enregistré. Réessaie dans un instant."
                save={(next) => publicTeamPolls.setResultsVisibility(clubSlug, tokens, pollId, next)}
              />
            </div>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="surface-card divide-y divide-border px-5">
            <Fold icon={<Users />} title="Qui a répondu quoi" detail={`${plural(totals.answered, "réponse")}, ${totals.noResponse} sans réponse`}>
              <TeamPollRecipients results={results} load={loadRecipients} timezone={timezone} />
            </Fold>
            <Fold icon={<Bell />} title="Relances" detail={sent ? `${sent} sur ${results.reminders.max} envoyée${sent > 1 ? "s" : ""}` : "Aucune pour l'instant"}>
              <ReminderEntries reminders={results.reminders} nextAutoAt={results.nextAutoReminderAt} timezone={timezone} />
            </Fold>
          </div>
          <Actions clubSlug={clubSlug} heading={heading} pollId={pollId} timezone={timezone} tokens={tokens} results={results} onChanged={reload} />
        </div>
      </div>
    </div>
  );
}

function Bars({ options, answered }: { options: PollResultsDto["options"]; answered: number }) {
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

const ROW = "flex min-h-16 w-full items-center gap-4 py-3 text-left [&_svg]:shrink-0";
const RowText = ({ title, detail }: { title: string; detail?: string }) => (
  <span className="text-reflow min-w-0 flex-1">
    <span className="block text-base font-semibold tracking-[-0.02em]">{title}</span>
    {detail ? <span className="block text-sm text-muted">{detail}</span> : null}
  </span>
);

/** Téléphone : une ligne qui s'ouvre sur place. Ordinateur : toujours ouverte, la place ne manque pas. */
function Fold({ icon, title, detail, children }: { icon: ReactNode; title: string; detail: string; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <section aria-labelledby={`${id}-t`} className="lg:py-5">
      <h2 id={`${id}-t`} className="type-section text-foreground max-lg:sr-only">
        {title}
      </h2>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className={cn(ROW, "text-foreground lg:hidden [&>svg]:size-[21px]")}>
        {icon}
        <RowText title={title} detail={detail} />
        <ChevronDown aria-hidden className={cn("text-subtle transition-transform", open && "rotate-180")} />
      </button>
      <div id={id} className={cn("pb-4 lg:pb-0 lg:pt-3", !open && "max-lg:hidden")}>
        {children}
      </div>
    </section>
  );
}

function Actions({ clubSlug, heading, pollId, timezone, tokens, results, onChanged }: { clubSlug: string; pollId: string; timezone: string; tokens: string[]; results: PollResultsDto; /** Titre du sondage, nommé dans les confirmations. */ heading: string; onChanged: () => void }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [busy, setBusy] = useState<"close" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const { totals } = results;

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), 4000);
    return () => clearTimeout(timer);
  }, [done]);

  async function close() {
    if (!(await confirm({ title: `Clore « ${heading} » ?`, description: "Plus personne ne pourra répondre. Les réponses reçues sont conservées.", confirmLabel: "Clore le sondage" }))) return;
    setBusy("close");
    setError(null);
    try {
      await publicTeamPolls.close(clubSlug, tokens, pollId);
      setDone("Sondage clos");
    } catch (e) {
      setError(teamPollError(e, "Le sondage n'a pas pu être clos."));
    } finally {
      setBusy(null);
      // Déjà clos par quelqu'un d'autre ou non : l'API fait foi.
      onChanged();
    }
  }

  async function remove() {
    const description = `${totals.answered > 1 ? `Ses ${totals.answered} réponses` : totals.answered === 1 ? "Sa réponse" : "Le sondage"} et son historique de relances seront effacés. Cette action est irréversible.`;
    if (!(await confirm({ title: `Supprimer « ${heading} » ?`, description, confirmLabel: "Supprimer le sondage", destructive: true }))) return;
    setBusy("delete");
    setError(null);
    try {
      await publicTeamPolls.remove(clubSlug, tokens, pollId);
      router.replace(teamPollsHref(clubSlug, "?supprime=1"));
    } catch (e) {
      setError(teamPollError(e, "Le sondage n'a pas pu être supprimé."));
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="surface-card divide-y divide-border px-5 [&_button>svg]:size-[21px]">
        {results.open ? (
          <button type="button" disabled={busy !== null} aria-busy={busy === "close"} onClick={() => void close()} className={cn(ROW, "text-foreground disabled:opacity-50")}>
            <Lock aria-hidden />
            <RowText title={busy === "close" ? "Clôture…" : "Clore le sondage"} detail="Plus personne ne pourra répondre" />
          </button>
        ) : null}
        {canReopen(results) ? (
          <ReopenPollAction
            pollId={pollId}
            closesAt={results.closesAt}
            timezone={timezone}
            informal
            trigger={(show) => (
              <button type="button" onClick={show} className={cn(ROW, "text-foreground")}>
                <RotateCcw aria-hidden />
                <RowText title="Rouvrir le sondage" detail="Pour recevoir d'autres réponses" />
              </button>
            )}
            describeError={(e) => teamPollError(e, "Le sondage n'a pas pu être rouvert.")}
            reopen={(id, closesAt) => publicTeamPolls.reopen(clubSlug, tokens, id, closesAt)}
            onReopened={() => {
              setDone("Sondage rouvert");
              onChanged();
            }}
          />
        ) : null}
        <button type="button" disabled={busy !== null} aria-busy={busy === "delete"} onClick={() => void remove()} className={cn(ROW, "text-danger disabled:opacity-50")}>
          <Trash2 aria-hidden />
          <RowText title={busy === "delete" ? "Suppression…" : "Supprimer le sondage"} />
        </button>
      </div>
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {confirmDialog}
      {done ? <Toast message={done} /> : null}
    </div>
  );
}
