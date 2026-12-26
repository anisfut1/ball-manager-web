import { browserApi } from "@/lib/api/browserClient";
import { publicTeamLife, type AttendanceMark, type CancelTrainingPeriodDto, type CoachBoardDto, type TrainingPeriodDto, type LaundryCandidateDto, type LaundryDto, type TrainingAttendanceValue, type TrainingRemindResultDto, type ConvocationPreviewDto, type MatchTeamLifeDto, type PutConvocationDraftDto, type CreateTrainingSeriesDto, type PeriodQuery, type TrainingOccurrenceDetailDto, type TrainingOccurrenceDto, type TrainingSeriesDto, type UpdateTrainingOccurrenceDto, type UpdateTrainingSeriesDto } from "@/lib/api/teamLife";

/**
 * Gestion des entraînements d'une équipe, quel que soit le point d'entrée :
 * espace club (compte : admin, coach de l'équipe) ou espace public (coach /
 * admin du club via son lien personnel). Mêmes écrans, le serveur revérifie
 * les droits à chaque appel — même principe que `TablesClient`.
 */
export interface TeamLifeClient {
  listSeries(teamId: string): Promise<{ series: TrainingSeriesDto[] }>;
  createSeries(teamId: string, body: CreateTrainingSeriesDto): Promise<{ series: TrainingSeriesDto[] }>;
  updateSeries(seriesId: string, body: UpdateTrainingSeriesDto): Promise<{ series: TrainingSeriesDto[] }>;
  stopSeries(seriesId: string, from?: string): Promise<{ series: TrainingSeriesDto[] }>;
  listTrainings(teamId: string, period?: PeriodQuery): Promise<{ trainings: TrainingOccurrenceDto[] }>;
  detail(occurrenceId: string): Promise<TrainingOccurrenceDetailDto>;
  updateOccurrence(occurrenceId: string, body: UpdateTrainingOccurrenceDto): Promise<TrainingOccurrenceDto>;
  cancel(occurrenceId: string, reason: string | null): Promise<TrainingOccurrenceDto>;
  restore(occurrenceId: string): Promise<TrainingOccurrenceDto>;
  /** Présence réelle (séance commencée) : présent / retard / absent. */
  markAttendance(occurrenceId: string, licencieId: string, status: TrainingAttendanceValue): Promise<unknown>;
  /** Toute la feuille de présence en un envoi. */
  markSheet(occurrenceId: string, marks: AttendanceMark[]): Promise<TrainingOccurrenceDto>;
  /** Carrousel du coach : 403 pour une équipe que la personne ne gère pas. */
  coachBoard(teamId: string): Promise<CoachBoardDto>;
  /** Séances à venir de chaque équipe gérée, entre deux dates incluses ; n'annule rien. */
  previewPeriod(from: string, to: string): Promise<TrainingPeriodDto>;
  cancelPeriod(body: CancelTrainingPeriodDto): Promise<TrainingPeriodDto>;
  // Lot 3 : lavage des maillots (le logiciel suggère, le coach décide).
  laundrySuggestions(matchId: string): Promise<{ candidates: LaundryCandidateDto[] }>;
  assignLaundry(matchId: string, licencieId: string): Promise<LaundryDto>;
  removeLaundry(matchId: string): Promise<LaundryDto>;
  // Lot 2 : disponibilités et convocation d'un match.
  match(matchId: string): Promise<MatchTeamLifeDto>;
  openAvailability(matchId: string): Promise<MatchTeamLifeDto>;
  /** Relance les sans réponse : notification générique + « attend ta réponse » sur l'accueil ; le message facultatif se lit sur leur accueil, jamais dans la notification. */
  remind(matchId: string, message?: string): Promise<MatchTeamLifeDto>;
  /** Relance les sans réponse d'une séance (même règles : 12 h entre deux relances, 3 au plus). */
  remindTraining(occurrenceId: string, message?: string): Promise<TrainingRemindResultDto>;
  saveDraft(matchId: string, body: PutConvocationDraftDto): Promise<MatchTeamLifeDto>;
  preview(matchId: string): Promise<ConvocationPreviewDto>;
  send(matchId: string): Promise<MatchTeamLifeDto>;
}

export function clubTeamLifeClient(clubId: string): TeamLifeClient {
  const api = browserApi.teamLife;
  return {
    listSeries: (teamId) => api.listSeries(clubId, teamId),
    createSeries: (teamId, body) => api.createSeries(clubId, teamId, body),
    updateSeries: (seriesId, body) => api.updateSeries(clubId, seriesId, body),
    stopSeries: (seriesId, from) => api.stopSeries(clubId, seriesId, from),
    listTrainings: (teamId, period) => api.listTrainings(clubId, teamId, period),
    detail: (occurrenceId) => api.detail(clubId, occurrenceId),
    updateOccurrence: (occurrenceId, body) => api.updateOccurrence(clubId, occurrenceId, body),
    cancel: (occurrenceId, reason) => api.cancel(clubId, occurrenceId, reason),
    restore: (occurrenceId) => api.restore(clubId, occurrenceId),
    markAttendance: (occurrenceId, licencieId, status) => api.markAttendance(clubId, occurrenceId, licencieId, status),
    markSheet: (occurrenceId, marks) => api.markSheet(clubId, occurrenceId, marks),
    coachBoard: (teamId) => api.coachBoard(clubId, teamId),
    previewPeriod: (from, to) => api.previewPeriod(clubId, from, to),
    cancelPeriod: (body) => api.cancelPeriod(clubId, body),
    laundrySuggestions: (matchId) => api.laundrySuggestions(clubId, matchId),
    assignLaundry: (matchId, licencieId) => api.assignLaundry(clubId, matchId, licencieId),
    removeLaundry: (matchId) => api.removeLaundry(clubId, matchId),
    match: (matchId) => api.match(clubId, matchId),
    openAvailability: (matchId) => api.openAvailability(clubId, matchId),
    remind: (matchId, message) => api.remind(clubId, matchId, message),
    remindTraining: (occurrenceId, message) => api.remindTraining(clubId, occurrenceId, message),
    saveDraft: (matchId, body) => api.saveDraft(clubId, matchId, body),
    preview: (matchId) => api.preview(clubId, matchId),
    send: (matchId) => api.send(clubId, matchId),
  };
}

export function publicTeamLifeClient(clubSlug: string, token: string): TeamLifeClient {
  const api = publicTeamLife;
  return {
    listSeries: (teamId) => api.listSeries(clubSlug, token, teamId),
    createSeries: (teamId, body) => api.createSeries(clubSlug, token, teamId, body),
    updateSeries: (seriesId, body) => api.updateSeries(clubSlug, token, seriesId, body),
    stopSeries: (seriesId, from) => api.stopSeries(clubSlug, token, seriesId, from),
    listTrainings: (teamId, period) => api.listTrainings(clubSlug, token, teamId, period),
    detail: (occurrenceId) => api.detail(clubSlug, token, occurrenceId),
    updateOccurrence: (occurrenceId, body) => api.updateOccurrence(clubSlug, token, occurrenceId, body),
    cancel: (occurrenceId, reason) => api.cancel(clubSlug, token, occurrenceId, reason),
    restore: (occurrenceId) => api.restore(clubSlug, token, occurrenceId),
    markSheet: (occurrenceId, marks) => api.markSheet(clubSlug, token, occurrenceId, marks),
    coachBoard: (teamId) => api.coachBoard(clubSlug, token, teamId),
    previewPeriod: (from, to) => api.previewPeriod(clubSlug, token, from, to),
    cancelPeriod: (body) => api.cancelPeriod(clubSlug, token, body),
    markAttendance: (occurrenceId, licencieId, status) => api.markAttendance(clubSlug, token, occurrenceId, licencieId, status),
    laundrySuggestions: (matchId) => api.laundrySuggestions(clubSlug, token, matchId),
    assignLaundry: (matchId, licencieId) => api.assignLaundry(clubSlug, token, matchId, licencieId),
    removeLaundry: (matchId) => api.removeLaundry(clubSlug, token, matchId),
    match: (matchId) => api.match(clubSlug, token, matchId),
    openAvailability: (matchId) => api.openAvailability(clubSlug, token, matchId),
    remind: (matchId, message) => api.remind(clubSlug, token, matchId, message),
    remindTraining: (occurrenceId, message) => api.remindTraining(clubSlug, token, occurrenceId, message),
    saveDraft: (matchId, body) => api.saveDraft(clubSlug, token, matchId, body),
    preview: (matchId) => api.preview(clubSlug, token, matchId),
    send: (matchId) => api.send(clubSlug, token, matchId),
  };
}
