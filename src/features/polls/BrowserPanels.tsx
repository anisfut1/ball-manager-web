"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { browserApi } from "@/lib/api/browserClient";
import type { PollResultsDto } from "@/lib/api/polls";
import { DraftActions } from "./DraftActions";
import { PollActions, type PollActionsClient } from "./PollActions";
import { RecipientsPanel, type RecipientsClient } from "./RecipientsPanel";
import { parseCategories } from "./results";

/** Câblage des composants du détail sur l'API navigateur (JWT). */

export function BrowserPollActions({ clubId, pollId, open, canExport, timezone, results }: { clubId: string; pollId: string; open: boolean; canExport: boolean; timezone: string; results: PollResultsDto }) {
  const searchParams = useSearchParams();
  const client = useMemo<PollActionsClient>(
    () => ({
      close: (id) => browserApi.polls.close(clubId, id),
      remind: (id, body) => browserApi.polls.remind(clubId, id, body),
      exportCsv: (id, categories) => browserApi.polls.exportCsv(clubId, id, categories),
    }),
    [clubId],
  );
  return <PollActions client={client} pollId={pollId} open={open} canExport={canExport} timezone={timezone} noResponse={results.totals.noResponse} quota={results.reminders} selection={parseCategories(searchParams.get("categories"))} />;
}

export function BrowserRecipients({ clubId, pollId, results, timezone, open }: { clubId: string; pollId: string; results: PollResultsDto; timezone: string; open: boolean }) {
  const client = useMemo<RecipientsClient>(
    () => ({
      recipients: (id, params) => browserApi.polls.recipients(clubId, id, params),
      remind: (id, body) => browserApi.polls.remind(clubId, id, body),
    }),
    [clubId],
  );
  return <RecipientsPanel client={client} pollId={pollId} results={results} timezone={timezone} open={open} />;
}

export function BrowserDraftActions({ clubId, clubSlug, pollId }: { clubId: string; clubSlug: string; pollId: string }) {
  return <DraftActions clubSlug={clubSlug} pollId={pollId} remove={(id) => browserApi.polls.remove(clubId, id)} />;
}
