"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { PollRecipientDto, PollRecipientListDto, PollResultsDto } from "@/lib/api/polls";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/Skeleton";
import { plural } from "@/features/polls/format";
import { ChooseAll, RecipientRow, useChosen } from "@/features/polls/recipients";

interface Page {
  key: string;
  rows: PollRecipientDto[];
  next: string | null;
}

const EMPTY: Record<string, string> = { no_response: "Tout le monde a répondu.", answered: "Aucune réponse pour l'instant.", unreachable: "Tout le monde est joignable." };

/** Qui a répondu quoi : sans réponse d'abord, puis les réponses (toutes, ou choix par choix) et les non joignables. */
export function TeamPollRecipients({ results, load, timezone, remind }: { results: PollResultsDto; load: (params: { status: string; cursor?: string }) => Promise<PollRecipientListDto>; timezone: string; /** Bouton de relance des personnes cochées ; absent : on ne peut pas relancer. */ remind?: (people: readonly PollRecipientDto[], label: string) => ReactNode }) {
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
    { value: "unreachable", label: "Sans compte", count: totals.unreachableNoResponse },
  ];
  const current = page?.key === key ? page : null;
  const choice = useChosen(`${key}|${totals.answered}|${results.reminders.used}`, current?.rows ?? []);
  const canChoose = remind !== undefined && status === "no_response";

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
      {canChoose && current?.rows.length ? (
        <div className="flex flex-col gap-3 pb-1 pt-2">
          <ChooseAll count={current.rows.length} waiting={totals.noResponse} chosen={choice.chosen.length} onAll={choice.all} onNone={choice.none} />
          {choice.chosen.length ? remind(choice.chosen, `Relancer ${plural(choice.chosen.length, "personne")}`) : null}
        </div>
      ) : null}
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
            <RecipientRow key={r.licencieId} person={r} timezone={timezone} detail={[r.team?.name, r.response ? null : r.reachable ? "pas encore répondu" : "sans compte"].filter(Boolean).join(", ")} selected={choice.has(r.licencieId)} onToggle={canChoose ? () => choice.toggle(r.licencieId) : undefined} />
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
