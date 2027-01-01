"use client";

import { useEffect, useState } from "react";
import type { PollRecipientDto, PollRecipientListDto, PollResultsDto } from "@/lib/api/polls";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDateTime } from "@/features/polls/format";

interface Page {
  key: string;
  rows: PollRecipientDto[];
  next: string | null;
}

const EMPTY: Record<string, string> = { no_response: "Tout le monde a répondu.", answered: "Aucune réponse pour l'instant.", unreachable: "Tout le monde est joignable." };

/** Qui a répondu quoi : sans réponse d'abord, puis les réponses (toutes, ou choix par choix) et les non joignables. */
export function TeamPollRecipients({ results, load, timezone }: { results: PollResultsDto; load: (params: { status: string; cursor?: string }) => Promise<PollRecipientListDto>; timezone: string }) {
  const { totals } = results;
  const [status, setStatus] = useState("no_response");
  const [page, setPage] = useState<Page | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [more, setMore] = useState<"idle" | "busy" | "failed">("idle");
  // Une relance ou un rechargement change `load` : la liste repart de la première page.
  const key = `${status}#${attempt}`;

  useEffect(() => {
    let cancelled = false;
    load({ status }).then(
      (r) => {
        if (cancelled) return;
        setPage({ key, rows: r.recipients, next: r.nextCursor });
        setFailedKey(null);
        setMore("idle");
      },
      () => !cancelled && setFailedKey(key),
    );
    return () => {
      cancelled = true;
    };
  }, [load, status, key]);

  const filters = [
    { value: "no_response", label: "Sans réponse", count: totals.noResponse },
    { value: "answered", label: "Réponses", count: totals.answered },
    ...(results.answerType === "text" ? [] : results.options.map((o) => ({ value: `option:${o.id}`, label: o.label, count: o.count }))),
    { value: "unreachable", label: "Non joignables", count: totals.unreachableNoResponse },
  ];
  const current = page?.key === key ? page : null;

  async function showMore() {
    if (!current?.next || more === "busy") return;
    setMore("busy");
    try {
      const r = await load({ status, cursor: current.next });
      // Filtre changé pendant l'attente : cette page n'est plus celle qu'on regarde.
      setPage((p) => (p?.key === current.key ? { ...p, rows: [...p.rows, ...r.recipients], next: r.nextCursor } : p));
      setMore("idle");
    } catch {
      setMore("failed");
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Select
        aria-label="Filtrer les personnes"
        value={status}
        onChange={(e) => {
          setStatus(e.target.value);
          setMore("idle");
        }}
      >
        {filters.map((f) => (
          <option key={f.value} value={f.value}>
            {f.label} ({f.count})
          </option>
        ))}
      </Select>
      {failedKey === key ? (
        <p role="alert" className="py-3 text-sm text-danger">
          La liste n&apos;a pas pu être chargée.{" "}
          <button type="button" className="font-medium underline underline-offset-4" onClick={() => setAttempt((n) => n + 1)}>
            Réessayer
          </button>
        </p>
      ) : !current ? (
        <Skeleton className="mt-2 h-28 w-full" />
      ) : current.rows.length === 0 ? (
        <p className="py-3 text-sm text-muted">{EMPTY[status] ?? "Personne n'a choisi cette réponse."}</p>
      ) : (
        <ul className="divide-y divide-border">
          {current.rows.map((r) => (
            <Person key={r.licencieId} person={r} timezone={timezone} />
          ))}
        </ul>
      )}
      {current?.next ? (
        <div className="flex flex-col items-start gap-2">
          <Button variant="secondary" loading={more === "busy"} onClick={showMore}>
            Voir plus
          </Button>
          {more === "failed" ? <p role="alert" className="text-sm text-danger">La suite n&apos;a pas pu être chargée. Réessaie.</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Réponse complète, jamais coupée (un texte libre peut être long), puis sa date. */
function Person({ person: r, timezone }: { person: PollRecipientDto; timezone: string }) {
  const name = `${r.firstName} ${r.lastName}`.trim();
  const answer = r.response ? (r.response.text ?? r.response.optionLabels.join(", ")) : null;
  return (
    <li className="flex items-start gap-3 py-3">
      <PersonAvatar name={name} />
      <div className="text-reflow min-w-0 flex-1 self-center">
        <p className="text-base font-semibold tracking-[-0.02em] text-foreground">{name}</p>
        {answer ? <p className="whitespace-pre-line text-sm text-foreground">{answer}</p> : null}
        {r.answeredAt ? <p className="type-meta">{formatDateTime(r.answeredAt, timezone)}</p> : null}
      </div>
      {answer ? null : <span className="type-meta self-center text-right">{r.reachable ? "Pas encore répondu" : "Sans compte"}</span>}
    </li>
  );
}
