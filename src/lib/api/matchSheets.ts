import type { ApiFetcher } from "./client";
import type { paths } from "./generated/schema";

type MatchSheetsToCollectDto = paths["/v1/clubs/{clubId}/match-sheets/to-collect"]["get"]["responses"][200]["content"]["application/json"];
export type MatchSheetToCollectDto = MatchSheetsToCollectDto["matches"][number];
export type MatchSheetDepositDto = paths["/v1/clubs/{clubId}/match-sheets/{matchId}"]["post"]["responses"][201]["content"]["application/json"];

/** POST …/match-sheets/:matchId/restore/:documentId — remet en service une feuille remplacée depuis moins de 30 jours. */
export async function restoreMatchSheet(fetcher: ApiFetcher, clubId: string, matchId: string, documentId: string): Promise<MatchSheetDepositDto> {
  return fetcher<MatchSheetDepositDto>(`/v1/clubs/${clubId}/match-sheets/${matchId}/restore/${documentId}`, { method: "POST" });
}

/** Code de l'erreur 409 : une feuille est déjà rattachée, le remplacement doit être confirmé. */
export const MATCH_SHEET_ALREADY_RECEIVED = "MATCH_SHEET_ALREADY_RECEIVED";

/** GET /v1/clubs/:clubId/match-sheets/to-collect — matchs joués sans feuille e-Marque (admin du club). */
export async function listMatchSheetsToCollect(fetcher: ApiFetcher, clubId: string): Promise<MatchSheetToCollectDto[]> {
  return (await fetcher<MatchSheetsToCollectDto>(`/v1/clubs/${clubId}/match-sheets/to-collect`)).matches;
}

/** POST /v1/clubs/:clubId/match-sheets/:matchId — envoie la feuille téléchargée par la personne dans FBI. */
export async function depositMatchSheet(fetcher: ApiFetcher, clubId: string, matchId: string, file: File, options: { replace?: boolean } = {}): Promise<MatchSheetDepositDto> {
  const form = new FormData();
  form.append("file", file);
  if (options.replace) form.append("replace", "true");
  return fetcher<MatchSheetDepositDto>(`/v1/clubs/${clubId}/match-sheets/${matchId}`, { method: "POST", body: form, timeoutMs: 60_000 });
}
