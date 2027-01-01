"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { PollRecipientDto, PollRecipientListDto, PollRecipientsParams, PollResultsDto } from "@/lib/api/polls";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { Mark } from "@/components/ui/Mark";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { useToast } from "@/lib/ui/use-toast";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import { formatDateTime, plural } from "./format";
import { RemindButton, type RemindClient } from "./RemindButton";
import { parseCategories } from "./results";

export interface RecipientsClient extends RemindClient {
  recipients: (pollId: string, params: PollRecipientsParams) => Promise<PollRecipientListDto>;
}

const PAGE_SIZE = 25;
const SEARCH_DEBOUNCE_MS = 300;
const DEFAULT = "no_response";

interface Page {
  key: string;
  rows: PollRecipientDto[];
  next: string | null;
}

/**
 * Qui a répondu quoi : sans réponse d'abord, puis les réponses (toutes, ou choix par choix) et les personnes sans compte.
 * Sans réponse et encore ouvert : on coche ceux qu'on veut relancer. État dans l'adresse (`?status=`).
 */
export function RecipientsPanel({ client, pollId, results, timezone, open }: { client: RecipientsClient; pollId: string; results: PollResultsDto; timezone: string; open: boolean }) {
  const params = useSearchParams();
  const categoriesKey = params.get("categories") ?? "";
  const { totals } = results;
  const filters = [
    { value: DEFAULT, label: "Sans réponse", count: totals.noResponse },
    { value: "answered", label: "Réponses", count: totals.answered },
    ...(results.answerType === "text" ? [] : results.options.map((o) => ({ value: `option:${o.id}`, label: o.label, count: o.count }))),
    { value: "unreachable", label: "Sans compte", count: totals.unreachableNoResponse },
  ];
  const asked = params.get("status") ?? DEFAULT;
  const status = filters.some((f) => f.value === asked) ? asked : DEFAULT;

  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState<Page | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [more, setMore] = useState<"idle" | "busy" | "failed">("idle");
  const [toast, setToast] = useToast();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  // Une relance, une clôture ou une réponse changent les chiffres : la liste repart de la première page.
  const key = `${status}|${categoriesKey}|${q}|${totals.answered}|${results.reminders.used}|${attempt}`;

  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    client.recipients(pollId, { status, categories: parseCategories(categoriesKey), q, limit: PAGE_SIZE }).then(
      (r) => {
        if (cancelled) return;
        setFailedKey(null);
        setPage({ key, rows: r.recipients, next: r.nextCursor });
        setSelected(new Set());
        setMore("idle");
      },
      () => !cancelled && setFailedKey(key),
    );
    return () => {
      cancelled = true;
    };
  }, [client, pollId, status, categoriesKey, q, key]);

  const current = page?.key === key ? page : null;

  async function showMore() {
    if (!current?.next || more === "busy") return;
    setMore("busy");
    try {
      const r = await client.recipients(pollId, { status, categories: parseCategories(categoriesKey), q, limit: PAGE_SIZE, cursor: current.next });
      // Filtre changé pendant l'attente : cette page n'est plus celle qu'on regarde.
      setPage((p) => (p?.key === current.key ? { ...p, rows: [...p.rows, ...r.recipients], next: r.nextCursor } : p));
      setMore("idle");
    } catch {
      setMore("failed");
    }
  }

  const canSelect = status === DEFAULT && open;
  const toggle = (id: string) =>
    setSelected((ids) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Select aria-label="Filtrer les personnes" value={status} onChange={(e) => rememberInUrl({ status: e.target.value === DEFAULT ? null : e.target.value })}>
          {filters.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label} ({f.count})
            </option>
          ))}
        </Select>
        <Input type="search" aria-label="Rechercher une personne" placeholder="Rechercher un nom" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {canSelect && selected.size > 0 ? <RemindButton client={client} pollId={pollId} quota={results.reminders} timezone={timezone} count={selected.size} label={`Relancer ${plural(selected.size, "personne")}`} licencieIds={[...selected]} categories={parseCategories(categoriesKey)} variant="secondary" announce={setToast} /> : null}
      {toast ? <Toast message={toast} /> : null}

      {failedKey === key ? (
        <p role="alert" className="py-3 text-sm text-danger">
          La liste n&apos;a pas pu être lue.{" "}
          <button type="button" className="font-medium underline underline-offset-4" onClick={() => setAttempt((n) => n + 1)}>
            Réessayer
          </button>
        </p>
      ) : !current ? (
        <Skeleton className="h-28 w-full" />
      ) : current.rows.length === 0 ? (
        <p className="py-3 text-sm text-muted">{q ? "Personne à ce nom dans cette liste." : status === DEFAULT ? "Tout le monde a répondu." : status === "answered" ? "Aucune réponse pour l'instant." : status === "unreachable" ? "Tout le monde a un compte." : "Personne n'a choisi cette réponse."}</p>
      ) : (
        <ul aria-label="Personnes" className="divide-y divide-border">
          {current.rows.map((r) => (
            <Person key={r.licencieId} person={r} timezone={timezone} selected={selected.has(r.licencieId)} onToggle={canSelect ? () => toggle(r.licencieId) : undefined} />
          ))}
        </ul>
      )}
      {current?.next ? (
        <div className="flex flex-col items-start gap-2">
          <Button loading={more === "busy"} onClick={() => void showMore()}>
            Voir plus
          </Button>
          {more === "failed" ? (
            <p role="alert" className="text-sm text-danger">
              La suite n&apos;a pas pu être lue. Réessayez.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Nom, catégorie et équipe, puis la réponse complète (un texte libre peut être long) et sa date. */
function Person({ person: r, timezone, selected, onToggle }: { person: PollRecipientDto; timezone: string; selected: boolean; onToggle?: () => void }) {
  const name = `${r.firstName} ${r.lastName}`.trim();
  const answer = r.response ? (r.response.text ?? r.response.optionLabels.join(", ")) : null;
  const content = (
    <>
      <PersonAvatar name={name} />
      <span className="text-reflow min-w-0 flex-1 self-center">
        <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{name}</span>
        <span className="block text-sm text-muted">{[r.category ?? "Sans catégorie", r.team?.name].filter(Boolean).join(", ")}</span>
        {answer ? <span className="mt-0.5 block whitespace-pre-line text-[15px] text-foreground">{answer}</span> : null}
        {r.answeredAt ? <span className="type-meta block">{formatDateTime(r.answeredAt, timezone)}</span> : null}
      </span>
    </>
  );
  return (
    <li>
      {onToggle ? (
        <label className="flex cursor-pointer items-center gap-3 py-3">
          {content}
          <input type="checkbox" className="peer sr-only" aria-label={`Choisir ${name}`} checked={selected} onChange={onToggle} />
          <Mark checked={selected} />
        </label>
      ) : (
        <div className="flex items-start gap-3 py-3">{content}</div>
      )}
    </li>
  );
}
