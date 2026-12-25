import type { ApiFetcher } from "./client";
import type { components } from "./generated/schema";

export type IssueDto = components["schemas"]["IssueDto"];

/** `dismissed` : retirées et toujours d'actualité. */
export interface IssuesDto {
  issues: IssueDto[];
  dismissed: IssueDto[];
}

/** GET /v1/clubs/:clubId/issues — §23 de la demande. */
export async function listIssues(fetcher: ApiFetcher, clubId: string): Promise<IssuesDto> {
  return fetcher<IssuesDto>(`/v1/clubs/${clubId}/issues`);
}

/** POST /v1/clubs/:clubId/issues/:matchId/resolve */
export async function resolveIssue(fetcher: ApiFetcher, clubId: string, matchId: string): Promise<{ resolved: boolean }> {
  return fetcher<{ resolved: boolean }>(`/v1/clubs/${clubId}/issues/${matchId}/resolve`, { method: "POST" });
}

/** POST /v1/clubs/:clubId/issues/dismiss — retire l'anomalie de la liste (elle revient si la situation change). */
export async function dismissIssue(fetcher: ApiFetcher, clubId: string, key: string): Promise<{ dismissed: boolean }> {
  return fetcher<{ dismissed: boolean }>(`/v1/clubs/${clubId}/issues/dismiss`, { method: "POST", body: { key } });
}

/** POST /v1/clubs/:clubId/issues/restore — remet dans la liste une anomalie retirée. */
export async function restoreIssue(fetcher: ApiFetcher, clubId: string, key: string): Promise<{ restored: boolean }> {
  return fetcher<{ restored: boolean }>(`/v1/clubs/${clubId}/issues/restore`, { method: "POST", body: { key } });
}
