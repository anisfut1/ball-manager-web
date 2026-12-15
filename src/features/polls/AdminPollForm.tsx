"use client";

import { useMemo } from "react";
import { browserApi } from "@/lib/api/browserClient";
import type { PollCategoryDto, PollGroupDto, PollDto, PollTeamOptionDto } from "@/lib/api/polls";
import { PollForm, type PollFormClient } from "./PollForm";

/** Création et modification d'un brouillon, branchées sur l'API navigateur (JWT). */
export function AdminPollForm({ clubId, clubSlug, timezone, categories, groups, teams, initial }: { clubId: string; clubSlug: string; timezone: string; categories: PollCategoryDto[]; groups: PollGroupDto[]; teams: PollTeamOptionDto[]; initial?: PollDto }) {
  const client = useMemo<PollFormClient>(
    () => ({
      audiencePreview: (audience) => browserApi.polls.audiencePreview(clubId, audience),
      create: (body) => browserApi.polls.create(clubId, body),
      update: (pollId, body) => browserApi.polls.update(clubId, pollId, body),
      send: (pollId) => browserApi.polls.send(clubId, pollId),
    }),
    [clubId],
  );
  return <PollForm client={client} clubSlug={clubSlug} timezone={timezone} categories={categories} groups={groups} teams={teams} initial={initial} />;
}
