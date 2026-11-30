import type { CoachTaskEventDto, CoachTaskListDto, CreateCoachTaskDto, UpdateCoachTaskDto } from "@/lib/api/coachTasks";

/**
 * Mêmes actions depuis l'administration (club_admin, JWT) et depuis l'espace
 * licencié (licencié « Admin », compte ou lien personnel) : l'écran ne
 * connaît que cette interface.
 */
export interface CoachTasksClient {
  list: (week?: string) => Promise<CoachTaskListDto>;
  create: (body: CreateCoachTaskDto) => Promise<string>;
  update: (taskId: string, body: UpdateCoachTaskDto) => Promise<void>;
  remove: (taskId: string) => Promise<void>;
  history: (filters: { taskId?: string; licencieId?: string }) => Promise<CoachTaskEventDto[]>;
}
