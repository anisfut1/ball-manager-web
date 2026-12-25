"use client";

import { useEffect, useState } from "react";
import type { PollRecipientDto, PollRecipientListDto, PollResultsDto } from "@/lib/api/polls";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/components/ui/cn";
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
    <section aria-labelledby="recipients-title" className="flex flex-col gap-3">
      <SectionHeader id="recipients-title" title="Qui a répondu quoi" />
      <div role="group" aria-label="Filtrer les personnes" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {filters.map((f) => {
          const on = f.value === status;
          return (
            <button
              key={f.value}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setStatus(f.value);
                setMore("idle");
              }}
              className={cn("inline-flex h-11 max-w-64 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 sm:h-9", on ? "border-foreground bg-foreground text-surface-raised" : "border-border-strong bg-surface-raised text-foreground hover:bg-surface-hover")}
            >
              <span className="truncate">{f.label}</span>
              <span className="type-numeric opacity-70">{f.count}</span>
            </button>
          );
        })}
      </div>
      {failedKey === key ? (
        <p role="alert" className="text-sm text-danger">
          La liste n&apos;a pas pu être chargée.{" "}
          <button type="button" className="font-medium underline underline-offset-4" onClick={() => setAttempt((n) => n + 1)}>
            Réessayer
          </button>
        </p>
      ) : !current ? (
        <Skeleton className="h-28 w-full rounded-[var(--radius-xl)]" />
      ) : current.rows.length === 0 ? (
        <p className="type-meta">{EMPTY[status] ?? "Personne n'a choisi cette réponse."}</p>
      ) : (
        <ul className="surface-card divide-y divide-border overflow-hidden">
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
    </section>
  );
}

/** Réponse complète, jamais coupée (un texte libre peut être long), puis sa date. */
function Person({ person: r, timezone }: { person: PollRecipientDto; timezone: string }) {
  const name = `${r.firstName} ${r.lastName}`.trim();
  const answer = r.response ? (r.response.text ?? r.response.optionLabels.join(" · ")) : null;
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <PersonAvatar name={name} />
      <div className="text-reflow min-w-0 flex-1 self-center">
        <p className="text-sm font-medium text-foreground">{name}</p>
        {answer ? <p className="whitespace-pre-line text-sm text-foreground">{answer}</p> : null}
        {r.answeredAt ? <p className="type-meta">{formatDateTime(r.answeredAt, timezone)}</p> : null}
      </div>
      {answer ? null : <span className="type-meta self-center text-right">{r.reachable ? "Pas encore répondu" : "Sans compte"}</span>}
    </li>
  );
}
