import type { ApiFetcher } from "./client";
import { publicFetch } from "./publicTokenTransport";
import type { components } from "./generated/schema";

/** Checklist hebdomadaire des coachs (docs/COACH_TASKS.md du back). */
export type CoachTaskDto = components["schemas"]["CoachTaskDto"];
export type CoachTaskListDto = components["schemas"]["CoachTaskListDto"];
export type CoachTaskRecurrence = components["schemas"]["CoachTaskRecurrence"];
export type CreateCoachTaskDto = components["schemas"]["CreateCoachTaskDto"];
export type UpdateCoachTaskDto = components["schemas"]["UpdateCoachTaskDto"];
export type MyCoachChecklistDto = components["schemas"]["MyCoachChecklistDto"];
export type CoachTaskEventDto = components["schemas"]["CoachTaskEventDto"];

export const RECURRENCE_LABELS: Record<CoachTaskRecurrence, string> = {
  once: "Une seule fois",
  weekly: "Chaque semaine",
  biweekly: "Toutes les 2 semaines",
  monthly: "Chaque mois, la première semaine",
};

// ─── Administration (club_admin) ────────────────────────────────────────────

export function listCoachTasks(fetcher: ApiFetcher, clubId: string, week?: string): Promise<CoachTaskListDto> {
  return fetcher<CoachTaskListDto>(`/v1/clubs/${clubId}/coach-tasks${week ? `?week=${encodeURIComponent(week)}` : ""}`);
}

/** Journal des coches / décoches (le plus récent d'abord), par tâche et / ou par coach. */
export async function listCoachTaskHistory(fetcher: ApiFetcher, clubId: string, filters: { taskId?: string; licencieId?: string } = {}): Promise<CoachTaskEventDto[]> {
  const search = new URLSearchParams();
  if (filters.taskId) search.set("taskId", filters.taskId);
  if (filters.licencieId) search.set("licencieId", filters.licencieId);
  const qs = search.toString();
  const { events } = await fetcher<{ events: CoachTaskEventDto[] }>(`/v1/clubs/${clubId}/coach-tasks/history${qs ? `?${qs}` : ""}`);
  return events;
}

export async function createCoachTask(fetcher: ApiFetcher, clubId: string, body: CreateCoachTaskDto): Promise<string> {
  const { id } = await fetcher<{ id: string }>(`/v1/clubs/${clubId}/coach-tasks`, { method: "POST", body });
  return id;
}

export async function updateCoachTask(fetcher: ApiFetcher, clubId: string, taskId: string, body: UpdateCoachTaskDto): Promise<void> {
  await fetcher<void>(`/v1/clubs/${clubId}/coach-tasks/${taskId}`, { method: "PATCH", body });
}

export async function deleteCoachTask(fetcher: ApiFetcher, clubId: string, taskId: string): Promise<void> {
  await fetcher<void>(`/v1/clubs/${clubId}/coach-tasks/${taskId}`, { method: "DELETE" });
}

// ─── Espace licencié (coach connecté) ───────────────────────────────────────

const base = (clubSlug: string) => `/v1/public/clubs/${encodeURIComponent(clubSlug)}/coach-tasks`;

export function getMyCoachChecklist(clubSlug: string, token: string, week?: string): Promise<MyCoachChecklistDto> {
  return publicFetch<MyCoachChecklistDto>(base(clubSlug), token, { query: { week } });
}

export function setCoachTaskDone(clubSlug: string, token: string, taskId: string, done: boolean, week: string): Promise<MyCoachChecklistDto> {
  return done
    ? publicFetch<MyCoachChecklistDto>(`${base(clubSlug)}/${taskId}/done`, token, { method: "PUT", body: { week } })
    : publicFetch<MyCoachChecklistDto>(`${base(clubSlug)}/${taskId}/done`, token, { method: "DELETE", query: { week } });
}

// ─── Espace licencié : gestion par un licencié « Admin » ────────────────────

const adminBase = (clubSlug: string) => `${base(clubSlug)}/admin`;

export function publicAdminCoachTasks(clubSlug: string, token: string) {
  return {
    list: (week?: string) => publicFetch<CoachTaskListDto>(adminBase(clubSlug), token, { query: { week } }),
    create: async (body: CreateCoachTaskDto) => (await publicFetch<{ id: string }>(adminBase(clubSlug), token, { method: "POST", body })).id,
    update: async (taskId: string, body: UpdateCoachTaskDto) => {
      await publicFetch<void>(`${adminBase(clubSlug)}/${taskId}`, token, { method: "PATCH", body });
    },
    remove: async (taskId: string) => {
      await publicFetch<void>(`${adminBase(clubSlug)}/${taskId}`, token, { method: "DELETE" });
    },
    history: async (filters: { taskId?: string; licencieId?: string }) =>
      (await publicFetch<{ events: CoachTaskEventDto[] }>(`${adminBase(clubSlug)}/history`, token, { query: filters })).events,
  };
}
