"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Trash2, Vote } from "lucide-react";
import { publicTeamPolls, type PollResultsDto, type TeamPollSummaryDto } from "@/lib/api/polls";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { BackButton, PageHeader, SectionHeader } from "@/components/ui/PageHeader";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { expectedCount, formatDateTime, percent, plural, pollHeading } from "@/features/polls/format";
import { canReopen } from "@/features/polls/reopen";
import { RemindButton } from "@/features/polls/RemindButton";
import { ResultsVisibilitySwitch } from "@/features/polls/ResultsVisibilitySwitch";
import { ReminderHistory } from "@/features/polls/ReminderHistory";
import { ReopenPollAction } from "@/features/polls/ReopenPollAction";
import { ApiError } from "@/lib/api/errors";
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
  const end = results.open ? `Jusqu'au ${formatDateTime(results.closesAt, timezone)}` : `Clos le ${formatDateTime(summary?.closedAt ?? results.closesAt, timezone)}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={back}
        title={heading}
        meta={
          <>
            {summary?.teams.map((t) => (
              <StatusBadge key={t.id} tone="neutral">
                {t.name}
              </StatusBadge>
            ))}
            <StatusBadge tone={results.open ? "info" : "neutral"}>{results.open ? "Ouvert" : "Clos"}</StatusBadge>
          </>
        }
        description={
          <>
            {sub ? <span className="block text-foreground">{sub}</span> : null}
            <span className="block">{end}</span>
          </>
        }
      />
      {justSent ? (
        <Notice tone="success" live>
          Envoyé à {plural(totals.targeted, "personne")}, dont {plural(totals.reachable, "joignable")}.
        </Notice>
      ) : null}
      <Actions clubSlug={clubSlug} pollId={pollId} timezone={timezone} tokens={tokens} results={results} onChanged={reload} />

      <dl aria-label="Réponses reçues" className="surface-card grid grid-cols-3 divide-x divide-border">
        <Stat label="Réponses" value={`${totals.answered}/${expectedCount(totals.answered, totals.noResponse)}`} />
        <Stat label="Sans réponse" value={String(totals.noResponse)} />
        <Stat label="Non joignables" value={String(totals.unreachableNoResponse)} />
      </dl>

      {results.answerType !== "text" && results.options.length > 0 ? (
        <section aria-labelledby="bars-title" className="surface-card flex flex-col gap-4 p-4 sm:p-6">
          <SectionHeader id="bars-title" title="Résultats" description={results.answerType === "multiple" ? "Part des personnes qui ont répondu. Plusieurs choix possibles." : undefined} />
          <ul className="flex flex-col gap-4">
            {results.options.map((o) => {
              const pct = percent(o.count, totals.answered);
              return (
                <li key={o.id} className="flex flex-col gap-1.5">
                  <p className="flex justify-between gap-3 text-sm">
                    <span className="text-reflow font-medium text-foreground">{o.label}</span>
                    <span className="type-numeric shrink-0 text-muted">
                      {o.count} · {pct} %
                    </span>
                  </p>
                  <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <ResultsVisibilitySwitch
        value={results.resultsVisibility}
        label="Montrer les résultats aux joueurs"
        failure="Le réglage n'a pas été enregistré. Réessaie dans un instant."
        save={(next) => publicTeamPolls.setResultsVisibility(clubSlug, tokens, pollId, next)}
      />
      <TeamPollRecipients results={results} load={loadRecipients} timezone={timezone} />
      <ReminderHistory reminders={results.reminders} nextAutoAt={results.nextAutoReminderAt} timezone={timezone} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 p-3 sm:p-4">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="type-numeric text-[28px] leading-none text-foreground">{value}</dd>
    </div>
  );
}

function Actions({ clubSlug, pollId, timezone, tokens, results, onChanged }: { clubSlug: string; pollId: string; timezone: string; tokens: string[]; results: PollResultsDto; onChanged: () => void }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [busy, setBusy] = useState<"close" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reopened, setReopened] = useState(false);
  const { totals } = results;

  useEffect(() => {
    if (!reopened) return;
    const timer = setTimeout(() => setReopened(false), 4000);
    return () => clearTimeout(timer);
  }, [reopened]);

  async function close() {
    if (!(await confirm({ title: "Clore ce sondage ?", description: "Plus personne ne pourra répondre. Les réponses reçues sont conservées.", confirmLabel: "Clore" }))) return;
    setBusy("close");
    setError(null);
    try {
      await publicTeamPolls.close(clubSlug, tokens, pollId);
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
    if (!(await confirm({ title: "Supprimer ce sondage ?", description, confirmLabel: "Supprimer", destructive: true }))) return;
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
      <div className="flex flex-wrap items-start gap-2">
        {results.open && totals.noResponse > 0 ? (
          <RemindButton
            client={{ remind: (id, body) => publicTeamPolls.remind(clubSlug, tokens, id, body) }}
            pollId={pollId}
            quota={results.reminders}
            timezone={timezone}
            count={totals.noResponse}
            label={totals.noResponse === 1 ? "Relancer la personne sans réponse" : `Relancer les ${totals.noResponse} sans réponse`}
            onReminded={onChanged}
            describeError={teamRemindError}
          />
        ) : null}
        {results.open ? (
          <Button variant="secondary" icon={<Lock />} loading={busy === "close"} disabled={busy !== null} onClick={close}>
            Clore
          </Button>
        ) : null}
        {canReopen(results) ? (
          <ReopenPollAction
            pollId={pollId}
            closesAt={results.closesAt}
            timezone={timezone}
            informal
            describeError={(e) => teamPollError(e, "Le sondage n'a pas pu être rouvert.")}
            reopen={(id, closesAt) => publicTeamPolls.reopen(clubSlug, tokens, id, closesAt)}
            onReopened={() => {
              setReopened(true);
              onChanged();
            }}
          />
        ) : null}
        <Button variant="danger-ghost" icon={<Trash2 />} loading={busy === "delete"} disabled={busy !== null} onClick={remove}>
          Supprimer
        </Button>
      </div>
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {confirmDialog}
      {reopened ? <Toast message="Sondage rouvert" /> : null}
    </div>
  );
}
