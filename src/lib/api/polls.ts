import { apiFetch, type ApiBlobFetcher, type ApiFetcher } from "./client";
import { accountAccessFor } from "./publicTokenTransport";
import type { components } from "./generated/schema";

/** Sondages du club (espace club_admin / correspondant_club). Contrat : le back fait foi. */
export type PollDto = components["schemas"]["PollDto"];
export type PollOptionDto = components["schemas"]["PollOptionDto"];
export type PollAnswerType = components["schemas"]["PollAnswerType"];
export type PollAudienceDto = components["schemas"]["PollAudienceDto"];
export type PollAudienceType = components["schemas"]["PollAudienceType"];
export type PollResultsVisibility = components["schemas"]["PollResultsVisibility"];
export type PollCategoryDto = components["schemas"]["PollCategoryDto"];
export type PollGroupDto = components["schemas"]["PollGroupDto"];
export type PollAudienceGroup = components["schemas"]["PollAudienceGroup"];
export type PollCategoryListDto = components["schemas"]["PollCategoryListDto"];
export type PollAudiencePreviewDto = components["schemas"]["PollAudiencePreviewDto"];
export type CreatePollDto = components["schemas"]["CreatePollDto"];
export type UpdatePollDto = components["schemas"]["UpdatePollDto"];
export type PollResultsDto = components["schemas"]["PollResultsDto"];
export type PollRecipientListDto = components["schemas"]["PollRecipientListDto"];
export type PollRecipientDto = components["schemas"]["PollRecipientDto"];
export type PollRemindDto = components["schemas"]["PollRemindDto"];
export type PollRemindResultDto = components["schemas"]["PollRemindResultDto"];

export type PollTeamOptionDto = components["schemas"]["PollTeamOptionDto"];
export type PollPublicDto = components["schemas"]["PollPublicDto"];
export type PollPublicPerson = components["schemas"]["PollPublicPerson"];
export type PollPublicDetailDto = components["schemas"]["PollPublicDetailDto"];
export type PollRespondDto = components["schemas"]["PollRespondDto"];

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

/** Catégories d'âge et groupes (Staff puis Coachs) proposés comme destinataires. */
export async function listPollCategories(fetcher: ApiFetcher, clubId: string): Promise<PollCategoryListDto> {
  return fetcher<PollCategoryListDto>(`${base(clubId)}/categories`);
}

/** Équipes proposables : actives, avec au moins un licencié actif. */
export async function listPollTeams(fetcher: ApiFetcher, clubId: string): Promise<PollTeamOptionDto[]> {
  return (await fetcher<{ teams: PollTeamOptionDto[] }>(`${base(clubId)}/teams`)).teams;
}

export async function listPolls(fetcher: ApiFetcher, clubId: string, scope: PollScope = "club"): Promise<PollDto[]> {
  return (await fetcher<{ polls: PollDto[] }>(`${base(clubId)}${query({ scope })}`)).polls;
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

export type PollReopenDto = components["schemas"]["PollReopenDto"];

/** Rouvre un sondage clos (ou échu). Sans `closesAt`, le back garde la date d'origine si elle est encore à venir. */
export function reopenPoll(fetcher: ApiFetcher, clubId: string, pollId: string, closesAt?: string): Promise<PollDto> {
  const body: PollReopenDto = closesAt ? { closesAt } : {};
  return fetcher<PollDto>(`${base(clubId)}/${pollId}/reopen`, { method: "POST", body });
}

export function closePoll(fetcher: ApiFetcher, clubId: string, pollId: string): Promise<PollDto> {
  return fetcher<PollDto>(`${base(clubId)}/${pollId}/close`, { method: "POST" });
}

/** Montre (`respondents`) ou cache (`staff`) les totaux aux répondants, même après l'envoi. */
export function setPollResultsVisibility(fetcher: ApiFetcher, clubId: string, pollId: string, resultsVisibility: PollResultsVisibility): Promise<PollDto> {
  return fetcher<PollDto>(`${base(clubId)}/${pollId}/results-visibility`, { method: "PATCH", body: { resultsVisibility } });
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

// ── Espace licencié : répondre (les liens de l'appareil voyagent dans le corps, jamais dans l'URL) ──

const publicBase = (clubSlug: string, pollId: string) => `/v1/public/clubs/${encodeURIComponent(clubSlug)}/polls/${encodeURIComponent(pollId)}`;

export const publicPolls = {
  /** Détail pour les personnes suivies : 404 `POLL_NOT_FOUND` si aucune n'est destinataire. */
  detail: async (clubSlug: string, tokens: string[], pollId: string) => apiFetch<PollPublicDetailDto>(publicBase(clubSlug, pollId), { method: "POST", body: { tokens }, accessToken: await accountAccessFor(tokens) }),
  /** Répond (ou modifie) pour une personne ; 409 `POLL_CLOSED`, 400 `POLL_ANSWER_INVALID`. */
  respond: async (clubSlug: string, tokens: string[], pollId: string, answer: Omit<PollRespondDto, "tokens">) =>
    apiFetch<PollPublicDetailDto>(`${publicBase(clubSlug, pollId)}/respond`, { method: "POST", body: { tokens, ...answer }, accessToken: await accountAccessFor(tokens) }),
};

// ── Sondages d'équipe (coachs, espace public) : mêmes liens, toujours dans le corps ──

export type CreateTeamPollDto = components["schemas"]["CreateTeamPollDto"];
export type TeamPollSummaryDto = components["schemas"]["TeamPollSummaryDto"];
export type TeamPollListDto = components["schemas"]["TeamPollListDto"];

const teamPollsBase = (clubSlug: string, rest = "") => `/v1/public/clubs/${encodeURIComponent(clubSlug)}/team-polls${rest}`;

async function teamPollPost<T>(clubSlug: string, rest: string, tokens: string[], body: Record<string, unknown> = {}): Promise<T> {
  return apiFetch<T>(teamPollsBase(clubSlug, rest), { method: "POST", body: { ...body, tokens }, accessToken: await accountAccessFor(tokens) });
}

/** L'API calcule les droits de coach à partir des personnes de l'appareil ; un sondage d'une équipe non gérée répond 404 `POLL_NOT_FOUND`. */
export const publicTeamPolls = {
  /** Ouverts d'abord, puis clos depuis moins de 30 jours. */
  list: async (clubSlug: string, tokens: string[]) => (await teamPollPost<TeamPollListDto>(clubSlug, "/list", tokens)).polls,
  /** Crée ET envoie : il n'y a pas de brouillon. */
  create: (clubSlug: string, tokens: string[], body: Omit<CreateTeamPollDto, "tokens">) => teamPollPost<PollDto>(clubSlug, "", tokens, body),
  results: (clubSlug: string, tokens: string[], pollId: string) => teamPollPost<PollResultsDto>(clubSlug, `/${encodeURIComponent(pollId)}/results`, tokens),
  recipients: (clubSlug: string, tokens: string[], pollId: string, params: { status: string; cursor?: string }) => teamPollPost<PollRecipientListDto>(clubSlug, `/${encodeURIComponent(pollId)}/recipients`, tokens, params),
  remind: (clubSlug: string, tokens: string[], pollId: string, body: PollRemindDto) => teamPollPost<PollRemindResultDto>(clubSlug, `/${encodeURIComponent(pollId)}/remind`, tokens, body),
  close: (clubSlug: string, tokens: string[], pollId: string) => teamPollPost<PollDto>(clubSlug, `/${encodeURIComponent(pollId)}/close`, tokens),
  setResultsVisibility: (clubSlug: string, tokens: string[], pollId: string, resultsVisibility: PollResultsVisibility) => teamPollPost<PollDto>(clubSlug, `/${encodeURIComponent(pollId)}/results-visibility`, tokens, { resultsVisibility }),
  /** Sans `closesAt` : la date d'origine est gardée. */
  reopen: (clubSlug: string, tokens: string[], pollId: string, closesAt?: string) => teamPollPost<PollDto>(clubSlug, `/${encodeURIComponent(pollId)}/reopen`, tokens, closesAt ? { closesAt } : {}),
  remove: (clubSlug: string, tokens: string[], pollId: string) => teamPollPost<void>(clubSlug, `/${encodeURIComponent(pollId)}/delete`, tokens),
};
