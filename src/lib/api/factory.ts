import type { ApiBlobFetcher, ApiFetcher } from "./client";
import * as clubs from "./clubs";
import * as me from "./me";
import * as matches from "./matches";
import * as integrations from "./integrations";
import * as issues from "./issues";
import * as emarqueTracking from "./emarqueTracking";
import * as matchSheets from "./matchSheets";
import * as jobs from "./jobs";
import * as licencies from "./licencies";
import * as platform from "./platform";
import * as derogations from "./derogations";
import * as tables from "./tables";
import * as standings from "./standings";
import * as derogationRequests from "./derogationRequests";
import * as members from "./members";
import * as accounts from "./accounts";
import * as coachTasks from "./coachTasks";
import * as polls from "./polls";
import * as reminderPause from "./reminderPause";
import * as servicesStatus from "./servicesStatus";
import { clubTeamLife } from "./teamLife";
import type * as teamLife from "./teamLife";

/**
 * Fonctions ergonomiques (§40 de la demande) : un composant appelle
 * `api.matches.list(clubId)`, jamais une URL en dur. Une seule
 * implémentation (`createApi`) partagée entre le client serveur
 * (src/lib/api/server.ts) et le client navigateur
 * (src/lib/api/browserClient.ts) — seule la façon d'obtenir le jeton
 * d'accès diffère entre les deux (voir auth.server.ts / auth.browser.ts).
 */
export function createApi(fetcher: ApiFetcher, blobFetcher?: ApiBlobFetcher) {
  return {
    me: () => me.getMe(fetcher),
    /** Comptes de l'espace licencié rattachés aux fiches (file « Demandes de rattachement »). */
    accountLinks: {
      list: (clubId: string, status?: "active" | "pending" | "refused") => accounts.listAccountLinks(fetcher, clubId, status),
      queue: (clubId: string) => accounts.listAccountLinkQueue(fetcher, clubId),
      decide: (clubId: string, linkId: string, decision: "accept" | "refuse") => accounts.decideAccountLink(fetcher, clubId, linkId, decision),
      remove: (clubId: string, linkId: string) => accounts.removeAccountLink(fetcher, clubId, linkId),
      removeAccount: (clubId: string, linkId: string) => accounts.removeAccountFromClub(fetcher, clubId, linkId),
    },
    /** État des services automatiques (club_admin). */
    services: {
      status: (clubId: string) => servicesStatus.getServicesStatus(fetcher, clubId),
    },
    /** Pause des rappels automatiques (club_admin). */
    reminderPause: {
      get: (clubId: string) => reminderPause.getReminderPause(fetcher, clubId),
      set: (clubId: string, body: reminderPause.SetReminderPauseDto) => reminderPause.setReminderPause(fetcher, clubId, body),
      end: (clubId: string) => reminderPause.endReminderPause(fetcher, clubId),
    },
    /** Checklist hebdomadaire des coachs (administration). */
    coachTasks: {
      list: (clubId: string, week?: string) => coachTasks.listCoachTasks(fetcher, clubId, week),
      history: (clubId: string, filters?: { taskId?: string; licencieId?: string }) => coachTasks.listCoachTaskHistory(fetcher, clubId, filters),
      create: (clubId: string, body: coachTasks.CreateCoachTaskDto) => coachTasks.createCoachTask(fetcher, clubId, body),
      update: (clubId: string, taskId: string, body: coachTasks.UpdateCoachTaskDto) => coachTasks.updateCoachTask(fetcher, clubId, taskId, body),
      remove: (clubId: string, taskId: string) => coachTasks.deleteCoachTask(fetcher, clubId, taskId),
    },
    /** Sondages du club (club_admin et correspondant_club). `exportCsv` : client navigateur seulement. */
    polls: {
      categories: (clubId: string) => polls.listPollCategories(fetcher, clubId),
      teams: (clubId: string) => polls.listPollTeams(fetcher, clubId),
      list: (clubId: string, scope?: polls.PollScope) => polls.listPolls(fetcher, clubId, scope),
      get: (clubId: string, pollId: string) => polls.getPoll(fetcher, clubId, pollId),
      create: (clubId: string, body: polls.CreatePollDto) => polls.createPoll(fetcher, clubId, body),
      update: (clubId: string, pollId: string, body: polls.UpdatePollDto) => polls.updatePoll(fetcher, clubId, pollId, body),
      remove: (clubId: string, pollId: string) => polls.deletePoll(fetcher, clubId, pollId),
      audiencePreview: (clubId: string, audience: polls.PollAudienceDto) => polls.previewPollAudience(fetcher, clubId, audience),
      send: (clubId: string, pollId: string) => polls.sendPoll(fetcher, clubId, pollId),
      close: (clubId: string, pollId: string) => polls.closePoll(fetcher, clubId, pollId),
      reopen: (clubId: string, pollId: string, closesAt?: string) => polls.reopenPoll(fetcher, clubId, pollId, closesAt),
      setResultsVisibility: (clubId: string, pollId: string, visibility: polls.PollResultsVisibility) => polls.setPollResultsVisibility(fetcher, clubId, pollId, visibility),
      results: (clubId: string, pollId: string, categories?: readonly (string | null)[]) => polls.getPollResults(fetcher, clubId, pollId, categories),
      recipients: (clubId: string, pollId: string, params?: polls.PollRecipientsParams) => polls.listPollRecipients(fetcher, clubId, pollId, params),
      remind: (clubId: string, pollId: string, body: polls.PollRemindDto) => polls.remindPoll(fetcher, clubId, pollId, body),
      exportCsv: (clubId: string, pollId: string, categories?: readonly (string | null)[]) => {
        if (!blobFetcher) throw new Error("Export indisponible côté serveur : utilisez browserApi.");
        return polls.exportPollCsv(blobFetcher, clubId, pollId, categories);
      },
    },
    clubs: {
      list: () => clubs.listClubs(fetcher),
      get: (clubId: string) => clubs.getClub(fetcher, clubId),
      update: (clubId: string, body: clubs.UpdateClubDto) => clubs.updateClub(fetcher, clubId, body),
      capabilities: (clubId: string) => clubs.getClubCapabilities(fetcher, clubId),
      teams: (clubId: string) => clubs.listTeams(fetcher, clubId),
      createTeam: (clubId: string, body: clubs.CreateTeamDto) => clubs.createTeam(fetcher, clubId, body),
      updateTeam: (clubId: string, teamId: string, body: clubs.UpdateTeamDto) => clubs.updateTeam(fetcher, clubId, teamId, body),
      deletableTeamIds: (clubId: string) => clubs.listDeletableTeamIds(fetcher, clubId),
      deleteTeam: (clubId: string, teamId: string) => clubs.deleteTeam(fetcher, clubId, teamId),
    },
    matches: {
      list: (clubId: string, params?: matches.ListMatchesParams) => matches.listMatches(fetcher, clubId, params),
      get: (clubId: string, matchId: string) => matches.getMatch(fetcher, clubId, matchId),
      documents: (clubId: string, matchId: string) => matches.listMatchDocuments(fetcher, clubId, matchId),
      derogation: (clubId: string, matchId: string) => matches.getMatchDerogation(fetcher, clubId, matchId),
      checkDerogation: (clubId: string, matchId: string) => matches.checkMatchDerogation(fetcher, clubId, matchId),
      createDerogation: (clubId: string, matchId: string, body: matches.CreateDerogationDto) => matches.createDerogation(fetcher, clubId, matchId, body),
    },
    integrations: {
      get: (clubId: string) => integrations.getIntegrationStatus(fetcher, clubId),
      saveFbi: (clubId: string, body: integrations.SaveFbiCredentialsDto) => integrations.saveFbiCredentials(fetcher, clubId, body),
      testFbi: (clubId: string) => integrations.testFbiConnection(fetcher, clubId),
      processFbiJobs: (clubId: string) => integrations.processFbiJobs(fetcher, clubId),
      parseFbiDocuments: (clubId: string) => integrations.parseFbiDocuments(fetcher, clubId),
      triggerFbiScheduleReconciliation: (clubId: string) => integrations.triggerFbiScheduleReconciliation(fetcher, clubId),
      checkAllDerogations: (clubId: string) => integrations.checkAllDerogations(fetcher, clubId),
      triggerFfbbSync: (clubId: string) => integrations.triggerFfbbSync(fetcher, clubId),
      syncRuns: (clubId: string) => integrations.listSyncRuns(fetcher, clubId),
    },
    standings: {
      list: (clubId: string) => standings.listStandings(fetcher, clubId),
    },
    derogationRequests: {
      context: (clubId: string) => derogationRequests.getDerogationContext(fetcher, clubId),
      list: (clubId: string, params?: derogationRequests.ListDerogationRequestsParams) => derogationRequests.listDerogationRequests(fetcher, clubId, params),
      get: (clubId: string, requestId: string) => derogationRequests.getDerogationRequest(fetcher, clubId, requestId),
      create: (clubId: string, body: derogationRequests.CreateDerogationRequestDto) => derogationRequests.createDerogationRequest(fetcher, clubId, body),
      message: (clubId: string, requestId: string, message: string) => derogationRequests.postDerogationMessage(fetcher, clubId, requestId, message),
      action: (clubId: string, requestId: string, action: derogationRequests.DerogationAction, message?: string | null) => derogationRequests.performDerogationAction(fetcher, clubId, requestId, action, message),
      remove: (clubId: string, requestId: string) => derogationRequests.deleteDerogationRequest(fetcher, clubId, requestId),
      propose: (clubId: string, requestId: string, body: derogationRequests.ProposeDerogationSlotDto) => derogationRequests.proposeDerogationSlot(fetcher, clubId, requestId, body),
      official: (clubId: string, requestId: string, body: derogationRequests.OfficialDerogationDto) => derogationRequests.submitOfficialDerogation(fetcher, clubId, requestId, body),
      availability: (clubId: string, matchId: string, date: string) => derogationRequests.getDerogationAvailability(fetcher, clubId, matchId, date),
      checkSlot: (clubId: string, matchId: string, startAt: string, venueId: string | null) => derogationRequests.checkDerogationSlot(fetcher, clubId, matchId, startAt, venueId),
    },
    teamLife: {
      listSeries: (clubId: string, teamId: string) => clubTeamLife.listSeries(fetcher, clubId, teamId),
      createSeries: (clubId: string, teamId: string, body: teamLife.CreateTrainingSeriesDto) => clubTeamLife.createSeries(fetcher, clubId, teamId, body),
      updateSeries: (clubId: string, seriesId: string, body: teamLife.UpdateTrainingSeriesDto) => clubTeamLife.updateSeries(fetcher, clubId, seriesId, body),
      stopSeries: (clubId: string, seriesId: string, from?: string) => clubTeamLife.stopSeries(fetcher, clubId, seriesId, from),
      listTrainings: (clubId: string, teamId: string, period?: teamLife.PeriodQuery) => clubTeamLife.listTrainings(fetcher, clubId, teamId, period),
      detail: (clubId: string, occurrenceId: string) => clubTeamLife.detail(fetcher, clubId, occurrenceId),
      updateOccurrence: (clubId: string, occurrenceId: string, body: teamLife.UpdateTrainingOccurrenceDto) => clubTeamLife.updateOccurrence(fetcher, clubId, occurrenceId, body),
      cancel: (clubId: string, occurrenceId: string, reason: string | null) => clubTeamLife.cancel(fetcher, clubId, occurrenceId, reason),
      restore: (clubId: string, occurrenceId: string) => clubTeamLife.restore(fetcher, clubId, occurrenceId),
      planning: (clubId: string, params?: teamLife.PeriodQuery & { teamId?: string; kind?: "MATCH" | "TRAINING" }) => clubTeamLife.planning(fetcher, clubId, params),
      markAttendance: (clubId: string, occurrenceId: string, licencieId: string, status: teamLife.TrainingAttendanceValue) => clubTeamLife.markAttendance(fetcher, clubId, occurrenceId, licencieId, status),
      markSheet: (clubId: string, occurrenceId: string, marks: teamLife.AttendanceMark[]) => clubTeamLife.markSheet(fetcher, clubId, occurrenceId, marks),
      coachBoard: (clubId: string, teamId: string) => clubTeamLife.coachBoard(fetcher, clubId, teamId),
      previewPeriod: (clubId: string, from: string, to: string) => clubTeamLife.previewPeriod(fetcher, clubId, from, to),
      cancelPeriod: (clubId: string, body: teamLife.CancelTrainingPeriodDto) => clubTeamLife.cancelPeriod(fetcher, clubId, body),
      teamOverview: (clubId: string, teamId: string) => clubTeamLife.teamOverview(fetcher, clubId, teamId),
      laundrySuggestions: (clubId: string, matchId: string) => clubTeamLife.laundrySuggestions(fetcher, clubId, matchId),
      assignLaundry: (clubId: string, matchId: string, licencieId: string) => clubTeamLife.assignLaundry(fetcher, clubId, matchId, licencieId),
      removeLaundry: (clubId: string, matchId: string) => clubTeamLife.removeLaundry(fetcher, clubId, matchId),
      match: (clubId: string, matchId: string) => clubTeamLife.match(fetcher, clubId, matchId),
      openAvailability: (clubId: string, matchId: string) => clubTeamLife.openAvailability(fetcher, clubId, matchId),
      remind: (clubId: string, matchId: string, message?: string) => clubTeamLife.remind(fetcher, clubId, matchId, message),
      remindTraining: (clubId: string, occurrenceId: string, message?: string) => clubTeamLife.remindTraining(fetcher, clubId, occurrenceId, message),
      saveDraft: (clubId: string, matchId: string, body: teamLife.PutConvocationDraftDto) => clubTeamLife.saveDraft(fetcher, clubId, matchId, body),
      preview: (clubId: string, matchId: string) => clubTeamLife.preview(fetcher, clubId, matchId),
      send: (clubId: string, matchId: string) => clubTeamLife.send(fetcher, clubId, matchId),
    },
    members: {
      venues: (clubId: string) => members.listClubVenues(fetcher, clubId),
      updateVenue: (clubId: string, venueId: string, body: members.UpdateClubVenueDto) => members.updateClubVenue(fetcher, clubId, venueId, body),
      venueClosures: (clubId: string) => members.listVenueClosures(fetcher, clubId),
      createVenueClosure: (clubId: string, body: members.CreateVenueClosureDto) => members.createVenueClosure(fetcher, clubId, body),
      deleteVenueClosure: (clubId: string, closureId: string) => members.deleteVenueClosure(fetcher, clubId, closureId),
    },
    derogations: {
      list: (clubId: string) => derogations.listDerogations(fetcher, clubId),
      respond: (clubId: string, derogationId: string, body: derogations.RespondToDerogationDto) => derogations.respondToDerogation(fetcher, clubId, derogationId, body),
    },
    issues: {
      list: (clubId: string) => issues.listIssues(fetcher, clubId),
      resolve: (clubId: string, matchId: string) => issues.resolveIssue(fetcher, clubId, matchId),
      dismiss: (clubId: string, key: string) => issues.dismissIssue(fetcher, clubId, key),
      restore: (clubId: string, key: string) => issues.restoreIssue(fetcher, clubId, key),
    },
    emarqueTracking: {
      list: (clubId: string) => emarqueTracking.listEmarqueTracking(fetcher, clubId),
      relaunch: (clubId: string, matchId: string) => emarqueTracking.relaunchEmarqueTracking(fetcher, clubId, matchId),
    },
    /** Feuilles e-Marque à récupérer dans FBI et à déposer (club_admin). `deposit` : client navigateur seulement. */
    matchSheets: {
      toCollect: (clubId: string) => matchSheets.listMatchSheetsToCollect(fetcher, clubId),
      deposit: (clubId: string, matchId: string, file: File, options?: { replace?: boolean }) => matchSheets.depositMatchSheet(fetcher, clubId, matchId, file, options),
      restore: (clubId: string, matchId: string, documentId: string) => matchSheets.restoreMatchSheet(fetcher, clubId, matchId, documentId),
    },
    jobs: {
      get: (jobId: string) => jobs.getJob(fetcher, jobId),
      pollUntilTerminal: (jobId: string, options?: jobs.PollJobOptions) => jobs.pollJobUntilTerminal(fetcher, jobId, options),
    },
    licencies: {
      list: (clubId: string) => licencies.listLicencies(fetcher, clubId),
      get: (clubId: string, licencieId: string) => licencies.getLicencieProfile(fetcher, clubId, licencieId),
      updateProfile: (clubId: string, licencieId: string, body: licencies.UpdateLicencieProfileDto) => licencies.updateLicencieProfile(fetcher, clubId, licencieId, body),
      import: (clubId: string, body: licencies.ImportLicenciesDto) => licencies.importLicencies(fetcher, clubId, body),
      importFile: (clubId: string, file: File) => licencies.importLicencesFile(fetcher, clubId, file),
      requestFbiImport: (clubId: string) => licencies.requestFbiLicenceImport(fetcher, clubId),
      importStatus: (clubId: string) => licencies.getLicenceImportStatus(fetcher, clubId),
      autoAssignTeams: (clubId: string) => licencies.autoAssignTeams(fetcher, clubId),
      remove: (clubId: string, licencieId: string) => licencies.deleteLicencie(fetcher, clubId, licencieId),
      create: (clubId: string, body: licencies.CreateLicencieDto) => licencies.createLicencie(fetcher, clubId, body),
      uploadPhoto: (clubId: string, licencieId: string, body: { contentType: "image/webp" | "image/jpeg"; data: string }) => licencies.uploadLicenciePhoto(fetcher, clubId, licencieId, body),
      deletePhoto: (clubId: string, licencieId: string) => licencies.deleteLicenciePhoto(fetcher, clubId, licencieId),
    },
    platform: {
      listClubs: () => platform.listPlatformClubs(fetcher),
      createClub: (body: platform.CreateClubDto) => platform.createClub(fetcher, body),
      purgeEmarqueDocuments: () => platform.purgeEmarqueDocuments(fetcher),
      deleteOldSeasons: (clubId: string) => platform.deleteOldSeasons(fetcher, clubId),
      retryFailedEmarqueImports: () => platform.retryFailedEmarqueImports(fetcher),
      clubMembers: (clubId: string) => platform.listPlatformClubMembers(fetcher, clubId),
      grantClubAdmin: (clubId: string, email: string) => platform.grantPlatformClubAdmin(fetcher, clubId, email),
      revokeClubAdmin: (clubId: string, membershipId: string) => platform.revokePlatformClubAdmin(fetcher, clubId, membershipId),
    },
    tables: {
      list: (clubId: string, params?: tables.ListTableAssignmentsParams) => tables.listTableAssignments(fetcher, clubId, params),
      suggestions: (clubId: string, matchId: string, role: tables.TableAssignmentRole) => tables.getTableSuggestions(fetcher, clubId, matchId, role),
      assign: (clubId: string, matchId: string, role: tables.TableAssignmentRole, body: tables.PutTableAssignmentDto) => tables.putTableAssignment(fetcher, clubId, matchId, role, body),
      unassign: (clubId: string, matchId: string, role: tables.TableAssignmentRole) => tables.deleteTableAssignment(fetcher, clubId, matchId, role),
      setRefereeStatus: (clubId: string, matchId: string, noRefereeNeeded: boolean) => tables.setRefereeStatus(fetcher, clubId, matchId, noRefereeNeeded),
      listPublicAccess: (clubId: string) => tables.listPublicAccess(fetcher, clubId),
      resetPublicAccess: (clubId: string, licencieId: string) => tables.resetPublicAccess(fetcher, clubId, licencieId),
      invite: (clubId: string, licencieId: string) => tables.inviteToCreateAccount(fetcher, clubId, licencieId),
      inviteAll: (clubId: string) => tables.inviteEveryone(fetcher, clubId),
      claimRequests: (clubId: string) => tables.listClaimRequests(fetcher, clubId),
      decideClaimRequest: (clubId: string, requestId: string, decision: "approve" | "reject") => tables.decideClaimRequest(fetcher, clubId, requestId, decision),
    },
  };
}

export type Api = ReturnType<typeof createApi>;
