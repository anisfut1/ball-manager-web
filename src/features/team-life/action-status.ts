import type { ActionCenterActionDto, ActionCenterDto } from "@/lib/api/teamLife";

/**
 * « À faire » ou « fait » : une seule règle pour la liste, les nombres des
 * onglets et l'app (même fonction dans ball-manager-app, plan 21).
 */

export type CoachMatchAction = Extract<ActionCenterActionDto, { type: "COACH_MATCH" }>;
export type AnswerableAction = Extract<ActionCenterActionDto, { type: "TRAINING_RESPONSE" | "MATCH_AVAILABILITY" | "CONVOCATION_RESPONSE" }>;

/** Réponses données sur place, par clé d'action, en attendant le prochain chargement. */
export type LocalAnswers = Readonly<Record<string, string | null>>;

/** `todo` : attend quelque chose ; `done` : fait, modifiable ; `info` : à lire, rien à faire. */
export type ActionStatus = "todo" | "done" | "info";

export function isAnswerable(a: ActionCenterActionDto): a is AnswerableAction {
  return a.type === "TRAINING_RESPONSE" || a.type === "MATCH_AVAILABILITY" || a.type === "CONVOCATION_RESPONSE";
}

/** Clé stable d'une action (liste React, réponse locale). */
export function actionKey(a: ActionCenterActionDto): string {
  switch (a.type) {
    case "TRAINING_RESPONSE":
      return `T:${a.training.id}:${a.licencieId}`;
    case "MATCH_AVAILABILITY":
      return `A:${a.match.id}:${a.licencieId}`;
    case "CONVOCATION_RESPONSE":
      return `C:${a.match.id}:${a.licencieId}`;
    case "LAUNDRY_DUTY":
      return `L:${a.match.id}:${a.licencieId}`;
    case "COACH_MATCH":
      return `coach-match:${a.match.id}:${a.match.team.id}`;
    case "COACH_TRAINING_SUMMARY":
      return `coach-training:${a.training.id}`;
    case "CLUB_POLL":
      return `poll:${a.poll.id}`;
  }
}

/** Convocation envoyée, tout le monde a répondu, aucun refus à gérer, match inchangé. */
export function isConvocationSettled(a: CoachMatchAction): boolean {
  return a.stage === "CONVOCATION_SENT" && !a.matchChanged && (a.convocationCounts?.pending ?? 0) === 0 && (a.convocationCounts?.declined ?? 0) === 0;
}

/** Match à l'extérieur (pas de table à tenir) ou tous les postes pourvus. */
export function areTablesFilled(a: CoachMatchAction): boolean {
  return !a.tables || a.tables.filled >= a.tables.total;
}

export function isCoachMatchDone(a: CoachMatchAction): boolean {
  return isConvocationSettled(a) && areTablesFilled(a) && a.laundryAssigned;
}

export function actionStatus(a: ActionCenterActionDto, answers: LocalAnswers = {}): ActionStatus {
  const key = actionKey(a);
  switch (a.type) {
    case "TRAINING_RESPONSE":
    case "MATCH_AVAILABILITY":
      return (key in answers ? answers[key] : a.currentResponse) ? "done" : "todo";
    case "CONVOCATION_RESPONSE": {
      if (a.matchClosed) return "info";
      const value = key in answers ? answers[key] : a.currentResponse;
      return value && value !== "PENDING" ? "done" : "todo";
    }
    case "LAUNDRY_DUTY":
      return a.seenAt !== null || answers[key] ? "done" : "todo";
    case "COACH_MATCH":
      return isCoachMatchDone(a) ? "done" : "todo";
    case "COACH_TRAINING_SUMMARY":
      return "info";
    case "CLUB_POLL":
      // Clos à la main avant sa date de fin : lecture seule.
      if (!a.open) return "info";
      return a.people.every((p) => p.currentResponse !== null) ? "done" : "todo";
  }
}

/** Convocations d'abord, puis disponibilités, puis l'ordre de l'API. */
export function byUrgency(a: ActionCenterActionDto, b: ActionCenterActionDto): number {
  const weight = (x: ActionCenterActionDto) => (x.type === "CONVOCATION_RESPONSE" ? 0 : x.type === "MATCH_AVAILABILITY" ? 1 : 2);
  return weight(a) - weight(b);
}

/**
 * Ce qui concerne UNE personne de l'appareil (un onglet de l'accueil). Un
 * sondage envoyé à deux enfants apparaît chez les deux, chacun avec sa réponse.
 * Personne inconnue de l'API : rien n'est caché.
 */
export function forPerson(data: ActionCenterDto, licencieId: string): ActionCenterDto {
  const person = data.people.find((p) => p.licencieId === licencieId);
  if (!person) return data;
  const coached = new Set(person.coachTeams.map((t) => t.id));
  const teamIds = new Set([...person.playerTeams.map((t) => t.id), ...coached]);
  const actions = data.actions.flatMap((a): ActionCenterActionDto[] => {
    if (a.type === "CLUB_POLL") {
      const people = a.people.filter((p) => p.licencieId === licencieId);
      return people.length ? [{ ...a, people }] : [];
    }
    // Par équipe coachée, pas par `coachLicencieId` : pour deux coachs d'une même équipe sur l'appareil, l'API n'en cite qu'un.
    if (a.type === "COACH_MATCH") return coached.has(a.match.team.id) ? [a] : [];
    if (a.type === "COACH_TRAINING_SUMMARY") return coached.has(a.training.team.id) ? [a] : [];
    return a.licencieId === licencieId ? [a] : [];
  });
  const matchConflicts = data.matchConflicts.filter((c) => c.licencieId === licencieId);
  return { ...data, people: [person], actions, matchConflicts, upcoming: data.upcoming.filter((e) => e.team !== null && teamIds.has(e.team.id)) };
}

/** Nombre de choses à faire pour une personne. */
export function todoCount(data: ActionCenterDto, licencieId: string, answers: LocalAnswers = {}): number {
  return forPerson(data, licencieId).actions.filter((a) => actionStatus(a, answers) === "todo").length;
}
