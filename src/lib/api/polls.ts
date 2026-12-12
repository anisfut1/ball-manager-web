import type { ApiBlobFetcher, ApiFetcher } from "./client";
import type { components } from "./generated/schema";

/** Sondages du club (espace club_admin / correspondant_club). Contrat : le back fait foi. */
export type PollDto = components["schemas"]["PollDto"];
/**
 * Élément de `GET /polls`. `answered` et `noResponse` sont ajoutés par le back
 * (PR « polls list answered ») mais absents de l'openapi de prod au moment du lot 5 :
 * facultatifs ici, à retirer après une régénération des types qui les contient.
 */
export type PollListItemDto = PollDto & { answered?: number; noResponse?: number };
export type PollOptionDto = components["schemas"]["PollOptionDto"];
export type PollAnswerType = components["schemas"]["PollAnswerType"];
export type PollAudienceDto = components["schemas"]["PollAudienceDto"];
export type PollAudienceType = components["schemas"]["PollAudienceType"];
export type PollResultsVisibility = components["schemas"]["PollResultsVisibility"];
export type PollCategoryDto = components["schemas"]["PollCategoryDto"];
export type PollAudiencePreviewDto = components["schemas"]["PollAudiencePreviewDto"];
export type CreatePollDto = components["schemas"]["CreatePollDto"];
export type UpdatePollDto = components["schemas"]["UpdatePollDto"];
export type PollResultsDto = components["schemas"]["PollResultsDto"];
export type PollRecipientListDto = components["schemas"]["PollRecipientListDto"];
export type PollRecipientDto = components["schemas"]["PollRecipientDto"];
export type PollRemindDto = components["schemas"]["PollRemindDto"];
export type PollRemindResultDto = components["schemas"]["PollRemindResultDto"];

export type PollScope = "club" | "team";

export interface PollRecipientsParams {
  /** `no_response`, `answered`, `unreachable` ou `option:<id>`. */
  status?: string;
  /** Catégories ; `null` = « Sans catégorie » (envoyé `_none`). */
  categories?: readonly (string | null)[];
  q?: string;
  cursor?: string;
  limit?: number;
}

const base = (clubId: string) => `/v1/clubs/${clubId}/polls`;

/** `U11,_none` : valeur du paramètre `categories` (`_none` = Sans catégorie). */
export function categoriesParam(categories: readonly (string | null)[]): string {
  return categories.map((c) => (c === null ? "_none" : c)).join(",");
}

function query(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function listPollCategories(fetcher: ApiFetcher, clubId: string): Promise<PollCategoryDto[]> {
  return (await fetcher<{ categories: PollCategoryDto[] }>(`${base(clubId)}/categories`)).categories;
}

export async function listPolls(fetcher: ApiFetcher, clubId: string, scope: PollScope = "club"): Promise<PollListItemDto[]> {
  return (await fetcher<{ polls: PollListItemDto[] }>(`${base(clubId)}${query({ scope })}`)).polls;
}

export function getPoll(fetcher: ApiFetcher, clubId: string, pollId: string): Promise<PollDto> {
  return fetcher<PollDto>(`${base(clubId)}/${pollId}`);
}

export function createPoll(fetcher: ApiFetcher, clubId: string, body: CreatePollDto): Promise<PollDto> {
  return fetcher<PollDto>(base(clubId), { method: "POST", body });
}

export function updatePoll(fetcher: ApiFetcher, clubId: string, pollId: string, body: UpdatePollDto): Promise<PollDto> {
  return fetcher<PollDto>(`${base(clubId)}/${pollId}`, { method: "PATCH", body });
}

export async function deletePoll(fetcher: ApiFetcher, clubId: string, pollId: string): Promise<void> {
  await fetcher<void>(`${base(clubId)}/${pollId}`, { method: "DELETE" });
}

export function previewPollAudience(fetcher: ApiFetcher, clubId: string, audience: PollAudienceDto): Promise<PollAudiencePreviewDto> {
  return fetcher<PollAudiencePreviewDto>(`${base(clubId)}/audience-preview`, { method: "POST", body: { audience } });
}

export function sendPoll(fetcher: ApiFetcher, clubId: string, pollId: string): Promise<PollDto> {
  return fetcher<PollDto>(`${base(clubId)}/${pollId}/send`, { method: "POST" });
}

export function closePoll(fetcher: ApiFetcher, clubId: string, pollId: string): Promise<PollDto> {
  return fetcher<PollDto>(`${base(clubId)}/${pollId}/close`, { method: "POST" });
}

export function getPollResults(fetcher: ApiFetcher, clubId: string, pollId: string, categories?: readonly (string | null)[]): Promise<PollResultsDto> {
  return fetcher<PollResultsDto>(`${base(clubId)}/${pollId}/results${query({ categories: categories?.length ? categoriesParam(categories) : undefined })}`);
}

export function listPollRecipients(fetcher: ApiFetcher, clubId: string, pollId: string, params: PollRecipientsParams = {}): Promise<PollRecipientListDto> {
  return fetcher<PollRecipientListDto>(
    `${base(clubId)}/${pollId}/recipients${query({ status: params.status, categories: params.categories?.length ? categoriesParam(params.categories) : undefined, q: params.q, cursor: params.cursor, limit: params.limit })}`,
  );
}

export function remindPoll(fetcher: ApiFetcher, clubId: string, pollId: string, body: PollRemindDto): Promise<PollRemindResultDto> {
  return fetcher<PollRemindResultDto>(`${base(clubId)}/${pollId}/remind`, { method: "POST", body });
}

/** CSV (BOM UTF-8) : `club_admin` seul. */
export function exportPollCsv(blobFetcher: ApiBlobFetcher, clubId: string, pollId: string, categories?: readonly (string | null)[]): Promise<Blob> {
  return blobFetcher(`${base(clubId)}/${pollId}/export.csv${query({ categories: categories?.length ? categoriesParam(categories) : undefined })}`);
}
