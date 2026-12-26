"use client";

import { useState } from "react";
import { Check, MessageCircle } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox, FormMessage, Textarea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { cn } from "@/components/ui/cn";
import { ApiError } from "@/lib/api/client";
import type { PollPublicDetailDto, PollPublicPerson, PollRespondDto } from "@/lib/api/polls";
import { dayOf, timeOf } from "@/features/team-life/labels";
import { percent, pollHeading } from "./format";

export const MAX_TEXT_ANSWER = 1000;

export interface PollAnswerClient {
  respond: (licencieId: string, answer: Pick<PollRespondDto, "optionIds" | "textAnswer">) => Promise<PollPublicDetailDto>;
}

interface Draft {
  optionIds: string[];
  text: string;
}

const draftOf = (person: PollPublicPerson | undefined): Draft => ({ optionIds: person?.currentResponse?.optionIds ?? [], text: person?.currentResponse?.textAnswer ?? "" });

function errorMessage(error: unknown): { text: string; closed: boolean } {
  if (error instanceof ApiError) {
    if (error.code === "POLL_CLOSED") return { text: "Ce sondage vient de se clore. Ta réponse n'a pas été enregistrée.", closed: true };
    if (error.code === "POLL_ANSWER_INVALID") return { text: "Cette réponse n'est pas valide. Vérifie ton choix et réessaie.", closed: false };
  }
  return { text: "Impossible d'enregistrer la réponse. Réessaie dans un instant.", closed: false };
}

/** Écran de réponse d'un sondage du club ou d'une équipe : une réponse par personne suivie, modifiable jusqu'à la clôture. */
export function PollAnswerScreen({ initial, client, timezone }: { initial: PollPublicDetailDto; client: PollAnswerClient; timezone: string }) {
  const [detail, setDetail] = useState(initial);
  const [personId, setPersonId] = useState(() => (initial.people.find((p) => p.currentResponse === null) ?? initial.people[0])?.licencieId ?? "");
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial.people.find((p) => p.currentResponse === null) ?? initial.people[0]));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);

  const { poll, people } = detail;
  const { heading, sub } = pollHeading(poll);
  const readOnly = !detail.open || closed;
  const person = people.find((p) => p.licencieId === personId) ?? people[0];
  const team = poll.scope === "team";

  function pick(next: PollPublicPerson) {
    setPersonId(next.licencieId);
    setDraft(draftOf(next));
    setError(null);
    setSaved(null);
  }

  function change(patch: Partial<Draft>) {
    setDraft((d) => ({ ...d, ...patch }));
    setError(null);
    setSaved(null);
  }

  async function submit() {
    if (!person) return;
    if (poll.answerType === "text" ? draft.text.trim() === "" : draft.optionIds.length === 0) {
      setError(poll.answerType === "text" ? "Écris ta réponse avant de l'envoyer." : "Choisis une réponse avant de l'envoyer.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const next = await client.respond(person.licencieId, poll.answerType === "text" ? { textAnswer: draft.text.trim() } : { optionIds: draft.optionIds });
      setDetail(next);
      setSaved(`Réponse enregistrée pour ${person.firstName}`);
      // Personne suivante sans réponse, s'il y en a une.
      const following = next.people.find((p) => p.licencieId !== person.licencieId && p.currentResponse === null);
      if (following) {
        setPersonId(following.licencieId);
        setDraft(draftOf(following));
      }
    } catch (e) {
      const mapped = errorMessage(e);
      setError(mapped.text);
      if (mapped.closed) setClosed(true);
    } finally {
      setBusy(false);
    }
  }

  const labelOf = (id: string) => poll.options.find((o) => o.id === id)?.label ?? "";
  const answerOf = (p: PollPublicPerson): string => (p.currentResponse ? (poll.answerType === "text" ? (p.currentResponse.textAnswer ?? "") : (p.currentResponse.optionIds ?? []).map(labelOf).join(", ")) : "Pas de réponse");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="info">{team && poll.teamName ? poll.teamName : "Sondage du club"}</StatusBadge>
          {readOnly ? <StatusBadge tone="neutral">Clos</StatusBadge> : null}
          <span className="type-meta">
            {readOnly ? "Clos" : "Jusqu'au"} {dayOf(poll.closesAt, timezone)} à {timeOf(poll.closesAt, timezone)}
          </span>
        </div>
        <h1 className="type-title text-reflow text-foreground">{heading}</h1>
        {sub ? <p className="text-reflow text-[17px] text-foreground">{sub}</p> : null}
        {poll.details ? <p className="text-reflow whitespace-pre-line text-[15px] text-muted">{poll.details}</p> : null}
      </header>

      {readOnly ? (
        <Card className="flex flex-col gap-3">
          <p className="text-sm font-medium text-foreground">{people.length > 1 ? "Les réponses données" : "Ta réponse"}</p>
          <ul className="flex flex-col gap-1.5">
            {people.map((p) => (
              <li key={p.licencieId} className="text-sm text-foreground">
                {people.length > 1 ? <span className="font-medium">{p.firstName} : </span> : null}
                <span className={p.currentResponse ? "" : "text-muted"}>{answerOf(p)}</span>
              </li>
            ))}
          </ul>
          <p className="type-meta">Le sondage est clos : il n&apos;est plus possible de répondre.</p>
        </Card>
      ) : person ? (
        <>
          {person.reminderMessage ? (
            <Notice tone="neutral" icon={<MessageCircle />} title={team ? "Message de ton coach" : "Message du club"}>
              <span className="whitespace-pre-line text-foreground">{person.reminderMessage}</span>
            </Notice>
          ) : null}
          <Card className="flex flex-col gap-5">
            {people.length > 1 ? (
              <div className="flex flex-col gap-2">
                <p className="text-[13px] font-medium text-foreground">Je réponds pour</p>
                <div role="group" aria-label="Je réponds pour" className="flex flex-wrap gap-2">
                  {people.map((p) => {
                    const on = p.licencieId === person.licencieId;
                    return (
                      <button
                        key={p.licencieId}
                        type="button"
                        aria-pressed={on}
                        onClick={() => pick(p)}
                        className={cn("flex min-h-11 min-w-24 flex-col items-center justify-center rounded-[var(--radius-md)] border px-4 py-1.5 text-sm font-medium transition-colors", on ? "border-foreground bg-foreground text-surface-raised" : "border-border-strong bg-surface-raised text-foreground hover:bg-surface-hover")}
                      >
                        {p.firstName}
                        {p.currentResponse ? <span className={cn("text-xs font-normal", on ? "opacity-80" : "text-muted")}>répondu</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {poll.answerType === "single" ? (
              <div role="radiogroup" aria-label={`Réponse pour ${person.firstName}`} className="flex flex-col gap-2">
                {poll.options.map((o) => {
                  const on = draft.optionIds[0] === o.id;
                  return (
                    <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => change({ optionIds: [o.id] })} className={cn("flex min-h-12 items-center gap-3 rounded-[var(--radius-md)] border px-4 py-2.5 text-left text-[15px] transition-colors", on ? "border-foreground bg-surface-muted font-medium text-foreground" : "border-border-strong bg-surface-raised text-foreground hover:bg-surface-hover")}>
                      <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", on ? "border-foreground bg-foreground text-surface-raised" : "border-border-strong")}>
                        {on ? <Check className="size-3.5" strokeWidth={2} /> : null}
                      </span>
                      {o.label}
                    </button>
                  );
                })}
              </div>
            ) : poll.answerType === "multiple" ? (
              <div role="group" aria-label={`Réponse pour ${person.firstName}`} className="flex flex-col divide-y divide-border rounded-[var(--radius-md)] border border-border-strong bg-surface-raised px-4">
                {poll.options.map((o) => (
                  <Checkbox key={o.id} label={o.label} checked={draft.optionIds.includes(o.id)} onChange={(e) => change({ optionIds: e.target.checked ? [...draft.optionIds, o.id] : draft.optionIds.filter((id) => id !== o.id) })} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="poll-text" className="text-[13px] font-medium text-foreground">
                  Ta réponse
                </label>
                <Textarea id="poll-text" value={draft.text} maxLength={MAX_TEXT_ANSWER} onChange={(e) => change({ text: e.target.value })} />
                <p className="type-meta text-right">
                  {draft.text.length} / {MAX_TEXT_ANSWER}
                </p>
              </div>
            )}

            {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
            {saved ? <FormMessage tone="success">{saved}</FormMessage> : null}
            <Button variant="primary" size="lg" loading={busy} onClick={() => void submit()}>
              Envoyer la réponse pour {person.firstName}
            </Button>
            <div className="flex flex-col gap-0.5">
              <p className="type-meta">Tu peux changer ta réponse jusqu&apos;à la clôture.</p>
              <p className="type-meta">{detail.resultsVisibility === "respondents" ? "Les totaux sont visibles par ceux qui ont répondu, jamais les noms." : team ? "Seuls les coachs et les responsables du club voient les réponses." : "Seuls les responsables du club voient les réponses."}</p>
            </div>
          </Card>
        </>
      ) : null}

      {detail.results ? <ResultsBars poll={poll} results={detail.results} /> : null}
      {readOnly && closed ? <Notice tone="info">Le club a clos ce sondage.</Notice> : null}
    </div>
  );
}

/** Résultats agrégés : jamais de nom. Texte libre : le nombre de réponses seulement. */
function ResultsBars({ poll, results }: { poll: PollPublicDetailDto["poll"]; results: NonNullable<PollPublicDetailDto["results"]> }) {
  return (
    <Card className="flex flex-col gap-4" aria-label="Résultats">
      <h2 className="type-section text-foreground">Résultats</h2>
      {poll.answerType === "text" || !results.options ? (
        <p className="text-sm text-foreground">{results.answered} {results.answered > 1 ? "réponses" : "réponse"}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {results.options.map((o) => {
            const rate = percent(o.count, results.answered);
            return (
              <li key={o.id} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-sm text-foreground">
                  <span>{o.label}</span>
                  <span className="type-numeric">{rate} % des répondants</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-[4px] bg-surface-sunken">
                  <div data-result-bar={o.id} className="h-full rounded-[4px] bg-chart-1" style={{ width: `${Math.min(100, results.answered > 0 ? (o.count / results.answered) * 100 : 0)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
