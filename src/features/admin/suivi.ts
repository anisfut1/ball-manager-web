import "server-only";
import { cache } from "react";
import { api } from "@/lib/api/server";
import type { DerogationListItemDto } from "@/lib/api/derogations";
import type { IssueDto, IssuesDto } from "@/lib/api/issues";
import type { ServicesStatusDto } from "@/lib/api/servicesStatus";

/**
 * Ce qui demande une action dans « Suivi » : mêmes données et mêmes règles
 * pour l'accueil, les pages et les compteurs (`SuiviCount`). `cache()` (une
 * seule requête serveur, comme dans `club-context.ts`) évite d'appeler deux
 * fois l'API quand le menu et la page affichent la même chose.
 */

const getIssues = cache(async (clubId: string): Promise<IssuesDto> => api.issues.list(clubId));

/** Anomalies à traiter : celles « corrigées automatiquement » (FBI fait foi, rien à faire) sont exclues — retour du club, 2026-10-01. */
export async function listIssuesToHandle(clubId: string): Promise<IssueDto[]> {
  return (await getIssues(clubId)).issues.filter((issue) => issue.status !== "auto_corrected");
}

/** Anomalies retirées à la main et toujours d'actualité. */
export async function listDismissedIssues(clubId: string): Promise<IssueDto[]> {
  return (await getIssues(clubId)).dismissed;
}

/** Toutes les dérogations FBI connues du club. */
export const listClubDerogations = cache(async (clubId: string): Promise<DerogationListItemDto[]> => api.derogations.list(clubId));

/** Dérogations qui attendent une réponse du club (badge « Action requise »). */
export async function listDerogationsToAnswer(clubId: string): Promise<DerogationListItemDto[]> {
  return (await listClubDerogations(clubId)).filter((derogation) => derogation.actionRequired);
}

/** État des services automatiques, lu une fois pour le bloc, l'onglet et le menu. */
export const getServicesStatus = cache(async (clubId: string): Promise<ServicesStatusDto> => api.services.status(clubId));

/** Nombre de services « À vérifier ». */
export async function countServicesToCheck(clubId: string): Promise<number> {
  const { reminders, ffbb, clubComputer, emarque } = await getServicesStatus(clubId);
  return [reminders, ffbb, clubComputer, emarque].filter((service) => service.state === "warning").length;
}
