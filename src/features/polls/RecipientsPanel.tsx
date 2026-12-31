"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { PollRecipientDto, PollRecipientListDto, PollRecipientsParams, PollResultsDto } from "@/lib/api/polls";
import { PersonAvatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Checkbox, FormMessage, Input } from "@/components/ui/Field";
import { SectionHeader } from "@/components/ui/PageHeader";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import { TabsNav } from "@/components/ui/Tabs";
import { formatDateTime } from "./format";
import { RemindButton, type RemindClient } from "./RemindButton";
import { parseCategories } from "./results";

export interface RecipientsClient extends RemindClient {
  recipients: (pollId: string, params: PollRecipientsParams) => Promise<PollRecipientListDto>;
}

const PAGE_SIZE = 25;
const SEARCH_DEBOUNCE_MS = 300;

interface Loaded {
  key: string;
  rows: PollRecipientDto[];
  total: number;
  nextCursor: string | null;
}

/** « Oui, Non » ou le texte libre. */
function answerText(r: PollRecipientDto): string {
  if (!r.response) return "—";
  return r.response.text ?? r.response.optionLabels.join(", ");
}

export function RecipientsPanel({ client, pollId, results, timezone, open }: { client: RecipientsClient; pollId: string; results: PollResultsDto; timezone: string; open: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const status = searchParams.get("status") ?? "no_response";
  const categories = parseCategories(searchParams.get("categories"));
  const categoriesKey = searchParams.get("categories") ?? "";

  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [more, setMore] = useState<{ busy: boolean; error: boolean }>({ busy: false, error: false });
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const key = `${status}|${categoriesKey}|${q}`;
  const loading = loaded?.key !== key && failedKey !== key;

  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    client.recipients(pollId, { status, categories: parseCategories(categoriesKey), q, limit: PAGE_SIZE }).then(
      (page) => {
        if (cancelled) return;
        setLoaded({ key, rows: page.recipients, total: page.total, nextCursor: page.nextCursor });
        setSelected(new Set());
      },
      () => {
        if (!cancelled) setFailedKey(key);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [client, pollId, status, categoriesKey, q, key]);

  async function showMore() {
    if (!loaded?.nextCursor) return;
    setMore({ busy: true, error: false });
    try {
      const page = await client.recipients(pollId, { status, categories, q, limit: PAGE_SIZE, cursor: loaded.nextCursor });
      setLoaded({ ...loaded, rows: [...loaded.rows, ...page.recipients], total: page.total, nextCursor: page.nextCursor });
      setMore({ busy: false, error: false });
    } catch {
      setMore({ busy: false, error: true });
    }
  }

  const href = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("status", next);
    params.delete("cursor");
    return `${pathname}?${params.toString()}`;
  };
  const tabs = [
    { value: "no_response", label: "Sans réponse", count: results.totals.noResponse },
    ...(results.answerType === "text" ? [{ value: "answered", label: "Ont répondu", count: results.totals.answered }] : results.options.map((o) => ({ value: `option:${o.id}`, label: o.label, count: o.count }))),
    { value: "unreachable", label: "Non joignables", count: results.totals.unreachableNoResponse },
  ];

  const rows = loaded?.key === key ? loaded.rows : [];
  const canSelect = status === "no_response" && open;
  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <section className="flex flex-col gap-4" aria-label="Destinataires">
      <SectionHeader title="Destinataires" />
      <TabsNav view label="Statut de réponse" items={tabs.map((t) => ({ href: href(t.value), label: t.label, count: t.count, active: t.value === status }))} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input type="search" aria-label="Rechercher un licencié" placeholder="Rechercher par nom" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:max-w-xs" />
        {canSelect && selected.size > 0 ? (
          <RemindButton client={client} pollId={pollId} quota={results.reminders} timezone={timezone} count={selected.size} label={`Relancer la sélection (${selected.size})`} licencieIds={[...selected]} categories={categories} variant="secondary" />
        ) : null}
      </div>

      {failedKey === key ? <FormMessage tone="danger">La liste n&apos;a pas pu être chargée. Rechargez la page.</FormMessage> : null}
      {loading ? <p role="status" className="type-meta">Chargement…</p> : null}
      {!loading && failedKey !== key && rows.length === 0 ? <p className="type-meta">Aucun licencié dans cette liste.</p> : null}
      {rows.length > 0 ? (
        <Table caption="Destinataires du sondage">
          <THead>
            <Tr>
              {canSelect ? <Th className="w-10"><span className="sr-only">Sélection</span></Th> : null}
              <Th>Licencié</Th>
              <Th>Catégorie</Th>
              <Th>Équipe</Th>
              <Th>Réponse</Th>
              <Th>Date</Th>
            </Tr>
          </THead>
          <TBody>
            {rows.map((r) => {
              const name = `${r.firstName} ${r.lastName}`.trim();
              return (
                <Tr key={r.licencieId}>
                  {canSelect ? (
                    <Td>
                      <Checkbox label={<span className="sr-only">{`Sélectionner ${name}`}</span>} checked={selected.has(r.licencieId)} onChange={() => toggle(r.licencieId)} className="min-h-0 py-0" />
                    </Td>
                  ) : null}
                  <Td>
                    <span className="flex items-center gap-2.5">
                      <PersonAvatar name={name} />
                      <span className="text-sm font-medium text-foreground">{name}</span>
                    </span>
                  </Td>
                  <Td>{r.category ?? "Sans catégorie"}</Td>
                  <Td>{r.team?.name ?? "—"}</Td>
                  <Td>{answerText(r)}</Td>
                  <Td>{r.answeredAt ? formatDateTime(r.answeredAt, timezone) : "—"}</Td>
                </Tr>
              );
            })}
          </TBody>
        </Table>
      ) : null}
      {loaded?.key === key && loaded.nextCursor ? (
        <div className="flex flex-col items-start gap-2">
          <Button variant="secondary" loading={more.busy} onClick={showMore}>
            Afficher plus
          </Button>
          {more.error ? <FormMessage tone="danger">Impossible de charger la suite. Réessayez.</FormMessage> : null}
        </div>
      ) : null}
    </section>
  );
}
