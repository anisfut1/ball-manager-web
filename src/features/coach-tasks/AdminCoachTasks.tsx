"use client";

import { useMemo } from "react";
import { browserApi } from "@/lib/api/browserClient";
import type { CoachTaskListDto } from "@/lib/api/coachTasks";
import { CoachTasksManager } from "./CoachTasksManager";
import type { CoachTasksClient } from "./client";

/** Administration > Tâches coachs (club_admin). */
export function AdminCoachTasks({ clubId, clubSlug, initial, timeZone }: { clubId: string; clubSlug: string; initial: CoachTaskListDto; timeZone: string }) {
  const client = useMemo<CoachTasksClient>(
    () => ({
      list: (week) => browserApi.coachTasks.list(clubId, week),
      create: (body) => browserApi.coachTasks.create(clubId, body),
      update: (taskId, body) => browserApi.coachTasks.update(clubId, taskId, body),
      remove: (taskId) => browserApi.coachTasks.remove(clubId, taskId),
      history: (filters) => browserApi.coachTasks.history(clubId, filters),
    }),
    [clubId],
  );
  return <CoachTasksManager client={client} playersHref={`/c/${clubSlug}/joueurs`} initial={initial} timeZone={timeZone} />;
}
