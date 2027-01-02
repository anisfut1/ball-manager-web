import type { Replies } from "@/features/team-life/use-replies";
import type { MyCoachChecklistDto } from "@/lib/api/coachTasks";
import type { MatchListItemDto } from "@/lib/api/matches";
import type { PublicHomeDto } from "@/lib/api/publicHome";
import type { ActionCenterActionDto, ActionCenterDto, TeamLifeMatchDto, TrainingOccurrenceDto } from "@/lib/api/teamLife";

/** Données fictives de l'accueil personnel (tests uniquement). Dates lointaines : toujours « à venir ». */
export const U13 = { id: "t13", name: "U13 (F)" };
export const U15 = { id: "t15", name: "U15 (M)" };

type Team = typeof U13;
type Action<T extends ActionCenterActionDto["type"]> = Extract<ActionCenterActionDto, { type: T }>;

export const listMatch = (id: string, team: Team, opponentName: string, matchDatetime: string, over: Partial<MatchListItemDto> = {}): MatchListItemDto => ({
  id,
  numero: "1502",
  journee: "9",
  matchDatetime,
  isHome: true,
  teamName: team.name,
  competitionName: "Départementale féminine", competitionType: "league",
  categoryLabel: null,
  opponentName,
  opponentLogoUrl: null,
  venueLabel: "Gymnase Clavel",
  scoreHome: null,
  scoreAway: null,
  status: "scheduled",
  emarqueStatus: "not_applicable",
  derogationStatus: null,
  ...over,
});

export const lifeMatch = (id: string, team: Team, opponent: string, over: Partial<TeamLifeMatchDto> = {}): TeamLifeMatchDto => ({
  id,
  team,
  startsAt: "2099-01-10T13:00:00.000Z",
  isHome: true,
  opponent,
  venueName: "Gymnase Clavel",
  venueAddress: "1 rue du Test",
  status: "scheduled",
  ...over,
});

export const training = (id: string, team: Team, startsAt = "2099-01-07T17:30:00.000Z", over: Partial<TrainingOccurrenceDto> = {}): TrainingOccurrenceDto => ({
  id,
  seriesId: null,
  team,
  startsAt,
  endsAt: startsAt.replace("T17:30", "T19:00"),
  location: { clubVenueId: null, venueName: "Gymnase Clavel", label: "Gymnase Clavel", address: null } as TrainingOccurrenceDto["location"],
  status: "scheduled",
  cancelReason: null,
  isModified: false,
  counts: null,
  canManage: false,
  attendance: null,
  ...over,
});

/** Une réponse déjà connue, sans rien envoyer. */
export const repliesOf = (value: string | null): Replies => ({ valueOf: () => value, seen: () => false, busy: () => false, failed: () => false, respond: async () => true, markSeen: () => undefined });

const PERSON = { licencieId: "l1", firstName: "Lina" };

export const trainingAction = (over: Partial<Action<"TRAINING_RESPONSE">> = {}): Action<"TRAINING_RESPONSE"> => ({ type: "TRAINING_RESPONSE", ...PERSON, training: training("e1", U13), currentResponse: null, reminderMessage: null, ...over });
export const availabilityAction = (over: Partial<Action<"MATCH_AVAILABILITY">> = {}): Action<"MATCH_AVAILABILITY"> => ({ type: "MATCH_AVAILABILITY", ...PERSON, match: lifeMatch("m3", U13, "Agde", { isHome: false, venueName: "Halle d'Agde" }), currentResponse: null, reminderMessage: null, reminded: true, ...over });
export const convocationAction = (over: Partial<Action<"CONVOCATION_RESPONSE">> = {}): Action<"CONVOCATION_RESPONSE"> => ({
  type: "CONVOCATION_RESPONSE",
  ...PERSON,
  match: lifeMatch("m1", U13, "Sète"),
  convocation: {
    revision: 1,
    meetingAt: "2099-01-10T12:00:00.000Z",
    meetingPoint: "Devant la salle",
    coachMessage: "Maillots rouges",
    matchSnapshot: { startsAt: "2099-01-10T13:00:00.000Z", isHome: true, opponent: "Sète", venueName: "Gymnase Clavel", venueAddress: "1 rue du Test", teamName: "U13 (F)" },
    message: "Convocation complète de Lina",
  },
  currentResponse: "PENDING",
  matchClosed: false,
  reminded: true,
  reminderMessage: null,
  ...over,
});
export const laundryAction = (over: Partial<Action<"LAUNDRY_DUTY">> = {}): Action<"LAUNDRY_DUTY"> => ({ type: "LAUNDRY_DUTY", ...PERSON, match: lifeMatch("m1", U13, "Sète"), seenAt: null, ...over });
export const pollAction = (over: Partial<Action<"CLUB_POLL">> = {}): Action<"CLUB_POLL"> => ({
  type: "CLUB_POLL",
  open: true,
  poll: { id: "p1", scope: "club", title: "Stage de février", question: "Un stage vous intéresse ?", details: null, answerType: "single", options: [], closesAt: "2099-02-01T21:00:00.000Z", teamName: null },
  people: [{ ...PERSON, currentResponse: null, reminded: true, reminderMessage: null }],
  ...over,
});
type CoachMatch = Action<"COACH_MATCH">;
/** L'API renvoie `null` pour les comptes d'une autre étape ; le schéma généré (`& unknown`) perd ce `null`. */
type CoachMatchOver = Partial<Omit<CoachMatch, "availabilityCounts" | "convocationCounts">> & { availabilityCounts?: CoachMatch["availabilityCounts"] | null; convocationCounts?: CoachMatch["convocationCounts"] | null };
export const coachMatchAction = (over: CoachMatchOver = {}): CoachMatch =>
  ({
  type: "COACH_MATCH",
  coachLicencieId: "l1",
  match: lifeMatch("m1", U13, "Sète"),
  stage: "PREPARE_CONVOCATION",
  availabilityCounts: { available: 8, unavailable: 2, uncertain: 0, noResponse: 3, total: 13 },
  convocationCounts: null,
  matchChanged: false,
  laundryAssigned: false,
  tables: { filled: 1, total: 3 },
  ...over,
  }) as CoachMatch;
export const coachTrainingAction = (): Action<"COACH_TRAINING_SUMMARY"> => ({ type: "COACH_TRAINING_SUMMARY", coachLicencieId: "l1", training: training("e1", U13, undefined, { counts: { present: 6, absent: 2, uncertain: 1, noResponse: 3, total: 12 } }) });

export const played = (id: string, team: Team, opponent: string, ours: number, theirs: number, day = "2020-01-04"): MatchListItemDto => listMatch(id, team, opponent, `${day}T14:00:00.000Z`, { scoreHome: ours, scoreAway: theirs, status: "played" });

export const homeOf = (over: Partial<PublicHomeDto> = {}): PublicHomeDto => ({
  licencie: { id: "l1", firstName: "Lina", lastName: "Exemple" },
  personalLinkEndsOn: null,
  roles: { coach: false, coordinator: false, admin: false },
  teams: [{ ...U13, relation: "PLAYER" }],
  upcoming: [
    { match: listMatch("m1", U13, "Sète", "2099-01-10T13:00:00.000Z"), relations: ["PLAYER"] },
    { match: listMatch("m3", U13, "Agde", "2099-01-17T10:00:00.000Z", { isHome: false, venueLabel: "Halle d'Agde", journee: "10" }), relations: ["PLAYER"] },
  ],
  recentResults: [
    { match: played("r1", U13, "Mauguio", 41, 35), relations: ["PLAYER"] },
    { match: played("r2", U13, "Lattes", 30, 44), relations: ["PLAYER"] },
  ],
  tableDuties: [],
  ...over,
});

export const COACH_HOME = homeOf({
  licencie: { id: "l1", firstName: "Alix", lastName: "Testeur" },
  roles: { coach: true, coordinator: false, admin: false },
  teams: [
    { ...U13, relation: "COACH" },
    { ...U15, relation: "COACH" },
  ],
  upcoming: homeOf().upcoming.map((e) => ({ ...e, relations: ["COACH"] })),
  tableDuties: [{ matchId: "m4", role: "SCORER", matchDatetime: "2099-01-20T14:00:00.000Z", teamName: "U15 (M)", opponentName: "Lunel", venueLabel: "Gymnase Clavel" }],
});

export const LINA: ActionCenterDto["people"][number] = { tokenIndex: 0, licencieId: "l1", firstName: "Lina", lastName: "Exemple", team: U13, playerTeams: [U13], coachTeams: [] };
export const ADAM: ActionCenterDto["people"][number] = { tokenIndex: 1, licencieId: "l2", firstName: "Adam", lastName: "Exemple", team: U15, playerTeams: [U15], coachTeams: [] };
export const ALIX: ActionCenterDto["people"][number] = { tokenIndex: 0, licencieId: "l1", firstName: "Alix", lastName: "Testeur", team: null, playerTeams: [], coachTeams: [U13, U15] };

export const trainingEvent = (id: string, team: Team, over: Partial<ActionCenterDto["upcoming"][number]> = {}): ActionCenterDto["upcoming"][number] => ({
  kind: "TRAINING",
  id,
  team,
  startsAt: "2099-01-07T17:30:00.000Z",
  endsAt: "2099-01-07T19:00:00.000Z",
  title: "Entraînement",
  isHome: null,
  location: "Gymnase Clavel",
  locationAddress: null, cancelReason: null,
  status: "scheduled",
  forFirstNames: ["Lina"],
  ...over,
});

export const centerOf = (over: Partial<ActionCenterDto> = {}): ActionCenterDto => ({ people: [LINA], canAddRelative: false, invalidTokenIndexes: [], actions: [], upcoming: [trainingEvent("e1", U13)], pollResults: [], matchConflicts: [], ...over });

export const checklistOf = (over: Partial<MyCoachChecklistDto> = {}): MyCoachChecklistDto => ({
  week: "2026-12-21",
  isCoach: true,
  items: [
    { taskId: "k1", title: "Envoyer la composition", notes: "Avant vendredi", recurrence: "weekly" as MyCoachChecklistDto["items"][number]["recurrence"], done: false, doneAt: null, overdue: true },
    { taskId: "k2", title: "Ranger le matériel", notes: null, recurrence: "weekly" as MyCoachChecklistDto["items"][number]["recurrence"], done: true, doneAt: "2026-12-22T10:00:00.000Z", overdue: false },
  ],
  ...over,
});
