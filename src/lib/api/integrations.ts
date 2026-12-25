import { ApiError, type ApiFetcher } from "./client";
import type { components } from "./generated/schema";

export type IntegrationStatusDto = components["schemas"]["IntegrationStatusDto"];
export type SaveFbiCredentialsDto = components["schemas"]["SaveFbiCredentialsDto"];
export type SyncRunDto = components["schemas"]["SyncRunDto"];

/** L'action est enregistrée pour l'ordinateur du club : à afficher comme une information, pas comme une erreur. */
export function isQueuedForClubComputer(error: unknown): error is ApiError {
  return error instanceof ApiError && error.code === "FBI_QUEUED_FOR_LOCAL_WORKER";
}

export interface TestFbiConnectionResult {
  success: boolean;
  message: string;
}

export interface ProcessFbiJobsResult {
  claimed: number;
  succeeded: number;
  failed: number;
  /** Demandes FBI dues, que l'ordinateur du club traitera. */
  pending: number;
  clubComputerActive: boolean;
}

export interface ParseFbiDocumentsResult {
  candidatesExamined: number;
  imported: number;
  errors: number;
}

/** GET /v1/clubs/:clubId/integrations — §19 de la demande. */
export async function getIntegrationStatus(fetcher: ApiFetcher, clubId: string): Promise<IntegrationStatusDto> {
  return fetcher<IntegrationStatusDto>(`/v1/clubs/${clubId}/integrations`);
}

/** POST /v1/clubs/:clubId/integrations/fbi — §20 de la demande : jamais stocké/loggé côté frontend, vider le mot de passe du formulaire après succès. */
export async function saveFbiCredentials(fetcher: ApiFetcher, clubId: string, body: SaveFbiCredentialsDto): Promise<{ saved: boolean }> {
  return fetcher<{ saved: boolean }>(`/v1/clubs/${clubId}/integrations/fbi`, { method: "POST", body });
}

/** POST /v1/clubs/:clubId/integrations/fbi/test — confié à l'ordinateur du club (`isQueuedForClubComputer`). */
export async function testFbiConnection(fetcher: ApiFetcher, clubId: string): Promise<TestFbiConnectionResult> {
  return fetcher<TestFbiConnectionResult>(`/v1/clubs/${clubId}/integrations/fbi/test`, { method: "POST" });
}

/**
 * POST /v1/clubs/:clubId/integrations/ffbb/sync — §22 de la demande : outil
 * de diagnostic admin, le cron backend fait déjà tourner ce même service.
 *
 * `timeoutMs` généreux, même raisonnement que `processFbiJobs`/
 * `checkAllDerogations` : `syncFfbb` (ball-manager-back) traite chaque match
 * du club un par un (lecture + upsert + historique), ce qui dépasse
 * largement les 20s par défaut dès que le club a plusieurs centaines de
 * matchs sur la saison — constaté en production, 2026-09-28 : "Relancer
 * maintenant" affichait "Synchronisation impossible. Réessaie." (timeout
 * client) pendant que la synchro continuait de réussir côté serveur
 * (`sync_runs.status = 'success'`), même classe de bug que celle déjà
 * corrigée pour `.../fbi/process-jobs`. `maxDuration: 300` côté
 * ball-manager-back (vercel.json) : marge de 20s sous ce plafond.
 */
export async function triggerFfbbSync(fetcher: ApiFetcher, clubId: string): Promise<{ syncRunId: string; status: string; stats: unknown }> {
  return fetcher(`/v1/clubs/${clubId}/integrations/ffbb/sync`, { method: "POST", timeoutMs: 280_000 });
}

/** POST /v1/clubs/:clubId/integrations/fbi/process-jobs : où en est la file FBI du club, vidée par l'ordinateur du club. */
export async function processFbiJobs(fetcher: ApiFetcher, clubId: string): Promise<ProcessFbiJobsResult> {
  return fetcher<ProcessFbiJobsResult>(`/v1/clubs/${clubId}/integrations/fbi/process-jobs`, { method: "POST" });
}

/**
 * POST /v1/clubs/:clubId/integrations/fbi/parse-documents — deuxième étape,
 * séparée de `processFbiJobs` : celle-ci ne fait que TÉLÉCHARGER les
 * documents e-Marque, elle ne les transforme jamais en composition/stats/
 * officiels affichables. Sans cet appel, un document reste "Téléchargé"
 * indéfiniment (constaté en production le 2026-09-24 : 14 documents
 * téléchargés, 0 importés — le parsing ne tournait que via le cron
 * quotidien `/internal/cron/emarque-parse`, voir docs/FBI.md côté
 * ball-manager-back). Pas de navigateur ici (OCR/PDF seulement) : plus
 * rapide par document que processFbiJobs, mais le timeout par défaut de
 * 20s reste trop court dès que plusieurs documents sont à traiter.
 */
export async function parseFbiDocuments(fetcher: ApiFetcher, clubId: string): Promise<ParseFbiDocumentsResult> {
  return fetcher<ParseFbiDocumentsResult>(`/v1/clubs/${clubId}/integrations/fbi/parse-documents`, { method: "POST", timeoutMs: 120_000 });
}

/**
 * POST /v1/clubs/:clubId/integrations/fbi/reconcile-schedule — rapprochement
 * calendrier FFBB/FBI (demande du club, voir docs/FBI.md côté
 * ball-manager-back) : "FBI est l'info réelle. si ya une info sur fbi pour
 * la même rencontre différente de ffbb, c'est une anomalie. si un match est
 * sur fbi, et pas sur ffbb, c'est à alerter aussi." FFBB reste la SEULE
 * source du calendrier — cet appel empile un job de VÉRIFICATION (jamais un
 * remplacement), consommé ensuite par `processFbiJobs`. Les anomalies
 * détectées apparaissent sur /admin/issues (IssueDto.integration ===
 * "fbi_schedule").
 */
export async function triggerFbiScheduleReconciliation(fetcher: ApiFetcher, clubId: string): Promise<{ queued: true }> {
  return fetcher<{ queued: true }>(`/v1/clubs/${clubId}/integrations/fbi/reconcile-schedule`, { method: "POST" });
}

export interface CheckAllDerogationsResult {
  derogationsFound: number;
  matched: number;
  unmatched: number;
}

/** POST /v1/clubs/:clubId/integrations/fbi/check-all-derogations : lecture seule, confiée à l'ordinateur du club (`isQueuedForClubComputer`). */
export async function checkAllDerogations(fetcher: ApiFetcher, clubId: string): Promise<CheckAllDerogationsResult> {
  return fetcher<CheckAllDerogationsResult>(`/v1/clubs/${clubId}/integrations/fbi/check-all-derogations`, { method: "POST" });
}

/**
 * GET /v1/clubs/:clubId/integrations/sync-runs — la route vit sous
 * `integrationsRouter`, monté à `/v1/clubs/:clubId/integrations` côté
 * ball-manager-back (voir `api/v1/index.ts`) : l'URL manquait `/integrations`
 * ici, causant un 404 "Route introuvable" à chaque chargement de
 * /admin/sync (constaté en production, voir docs/FFBB.md côté
 * ball-manager-back).
 */
export async function listSyncRuns(fetcher: ApiFetcher, clubId: string): Promise<SyncRunDto[]> {
  const { syncRuns } = await fetcher<{ syncRuns: SyncRunDto[] }>(`/v1/clubs/${clubId}/integrations/sync-runs`);
  return syncRuns;
}
