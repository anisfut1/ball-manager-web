"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { browserApi } from "@/lib/api/browserClient";
import type { PollResultsDto, PollResultsVisibility } from "@/lib/api/polls";
import { DeletePollAction } from "./DeletePollAction";
import { DraftActions } from "./DraftActions";
import { PollActions, type PollActionsClient } from "./PollActions";
import { RecipientsPanel, type RecipientsClient } from "./RecipientsPanel";
import { parseCategories } from "./results";
import { ResultsVisibilitySwitch } from "./ResultsVisibilitySwitch";

/** Câblage des composants du détail sur l'API navigateur (JWT). */

export function BrowserPollActions({ clubId, clubSlug, pollId, scope, open, canReopen, closesAt, canExport, timezone, results }: { clubId: string; clubSlug: string; pollId: string; scope: "club" | "team"; open: boolean; canReopen: boolean; closesAt: string; canExport: boolean; timezone: string; results: PollResultsDto }) {
  const searchParams = useSearchParams();
  const client = useMemo<PollActionsClient>(
    () => ({
      close: (id) => browserApi.polls.close(clubId, id),
      reopen: (id, closesAt) => browserApi.polls.reopen(clubId, id, closesAt),
      remind: (id, body) => browserApi.polls.remind(clubId, id, body),
      exportCsv: (id, categories) => browserApi.polls.exportCsv(clubId, id, categories),
    }),
    [clubId],
  );
  return (
    <div className="flex flex-wrap items-start gap-2">
      <PollActions client={client} pollId={pollId} open={open} canReopen={canReopen} closesAt={closesAt} canExport={canExport} timezone={timezone} noResponse={results.totals.noResponse} quota={results.reminders} selection={parseCategories(searchParams.get("categories"))} />
      <DeletePollAction clubSlug={clubSlug} pollId={pollId} scope={scope} answered={results.totals.answered} remove={(id) => browserApi.polls.remove(clubId, id)} />
    </div>
  );
}

export function BrowserResultsVisibility({ clubId, pollId, value }: { clubId: string; pollId: string; value: PollResultsVisibility }) {
  return <ResultsVisibilitySwitch value={value} save={(next) => browserApi.polls.setResultsVisibility(clubId, pollId, next)} />;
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
