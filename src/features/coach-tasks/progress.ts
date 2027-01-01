import { RECURRENCE_LABELS, type CoachTaskDto, type CoachTaskListDto } from "@/lib/api/coachTasks";

type Coach = CoachTaskListDto["coaches"][number];

export const coachName = (coaches: readonly Coach[], id: string): string => {
  const coach = coaches.find((c) => c.id === id);
  return coach ? `${coach.firstName} ${coach.lastName}` : "Une personne qui n'est plus coach";
};

/** La tâche concerne-t-elle ce coach ? `null` : tous les coachs. */
export const concerns = (task: CoachTaskDto, coachId: string | null): boolean => coachId === null || task.licencieId === coachId || (task.licencieId === null && (task.targets.length === 0 || task.targets.some((t) => t.licencieId === coachId)));

export const targetsOf = (task: CoachTaskDto, coachId: string | null) => task.targets.filter((t) => coachId === null || t.licencieId === coachId);

/** « Chaque semaine, tous les coachs » */
export const taskWho = (task: CoachTaskDto, coaches: readonly Coach[]): string => `${RECURRENCE_LABELS[task.recurrence]}, ${task.licencieId ? coachName(coaches, task.licencieId) : "tous les coachs"}`;

/** « 3 sur 11, il manque 8 coachs » ; un ou deux qui manquent sont nommés ; « Tout est fait ». */
export function progressText(task: CoachTaskDto, coaches: readonly Coach[]): string {
  const missing = task.targets.filter((t) => !t.done);
  if (missing.length === 0) return "Tout est fait";
  const first = (id: string) => coaches.find((c) => c.id === id)?.firstName ?? "une personne";
  const who = missing.length > 2 ? `${missing.length} coachs` : missing.map((t) => first(t.licencieId)).join(" et ");
  return `${task.targets.length - missing.length} sur ${task.targets.length}, il manque ${who}`;
}
