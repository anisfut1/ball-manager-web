import type { CreateTeamPollDto, PollAnswerType } from "@/lib/api/polls";
import { zonedIso } from "@/features/derogation-requests/labels";
import { closesAtFromPreset, REOPEN_PRESETS, type ReopenPresetId } from "@/features/polls/reopen";

/** Sondage d'équipe : mêmes limites, mêmes réglages de départ et mêmes messages que l'app (`team-poll-model.ts`). */
export const TITLE_MAX = 80;
export const QUESTION_MAX = 200;
export const DETAILS_MAX = 1000;
export const OPTION_MAX = 120;
export const OPTIONS_MIN = 2;
export const OPTIONS_LIMIT = 20;
export const TEAMS_LIMIT = 20;

export const CLOSE_PRESETS = REOPEN_PRESETS;

export interface TeamPollDraft {
  title: string;
  question: string;
  details: string;
  answerType: PollAnswerType;
  options: string[];
  teamIds: string[];
  /** Raccourci, ou « Autre date » (jour et heure au fuseau du club). */
  close: ReopenPresetId | "custom";
  closeDate: string;
  closeTime: string;
  playersSeeResults: boolean;
  autoRemind: boolean;
}

export function initialDraft(teamIds: string[]): TeamPollDraft {
  return { title: "", question: "", details: "", answerType: "single", options: ["", ""], teamIds, close: "3d", closeDate: "", closeTime: "", playersSeeResults: false, autoRemind: true };
}

/** Date de fin à envoyer, `null` tant qu'aucune date n'est choisie. */
export function closesAtOf(draft: Pick<TeamPollDraft, "close" | "closeDate" | "closeTime">, now: Date, timezone: string): string | null {
  if (draft.close !== "custom") return closesAtFromPreset(draft.close, now);
  return draft.closeDate && draft.closeTime ? zonedIso(draft.closeDate, draft.closeTime, timezone) : null;
}

export type DraftField = "title" | "question" | "details" | "options" | "teams" | "closesAt";
export type DraftErrors = Partial<Record<DraftField, string>>;

function optionsIssue(options: readonly string[]): string | null {
  const labels = options.map((o) => o.trim());
  if (labels.length < OPTIONS_MIN) return `Il faut au moins ${OPTIONS_MIN} choix.`;
  if (labels.length > OPTIONS_LIMIT) return `${OPTIONS_LIMIT} choix au plus.`;
  if (labels.some((l) => l === "")) return "Un choix est vide.";
  if (labels.some((l) => l.length > OPTION_MAX)) return `Un choix fait ${OPTION_MAX} caractères au plus.`;
  if (new Set(labels.map((l) => l.toLocaleLowerCase("fr"))).size < labels.length) return "Deux choix sont identiques.";
  return null;
}

/** Une erreur au plus par champ ; objet vide : sondage envoyable. */
export function draftErrors(draft: TeamPollDraft, now: Date, timezone: string): DraftErrors {
  const errors: DraftErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = "Donne un titre au sondage.";
  else if (title.length > TITLE_MAX) errors.title = `Le titre fait ${TITLE_MAX} caractères au plus.`;
  const question = draft.question.trim();
  if (!question) errors.question = "Écris la question.";
  else if (question.length > QUESTION_MAX) errors.question = `La question fait ${QUESTION_MAX} caractères au plus.`;
  if (draft.details.trim().length > DETAILS_MAX) errors.details = `Les précisions font ${DETAILS_MAX} caractères au plus.`;
  const options = draft.answerType === "text" ? null : optionsIssue(draft.options);
  if (options) errors.options = options;
  if (draft.teamIds.length === 0) errors.teams = "Choisis au moins une équipe.";
  else if (draft.teamIds.length > TEAMS_LIMIT) errors.teams = `${TEAMS_LIMIT} équipes au plus.`;
  const closesAt = closesAtOf(draft, now, timezone);
  if (!closesAt) errors.closesAt = "Choisis une date et une heure de fin.";
  else if (new Date(closesAt).getTime() <= now.getTime()) errors.closesAt = "Choisis une date dans le futur.";
  return errors;
}

/** Corps de l'envoi, libellés nettoyés ; `null` si le sondage n'est pas envoyable. */
export function toCreateBody(draft: TeamPollDraft, now: Date, timezone: string): Omit<CreateTeamPollDto, "tokens"> | null {
  const closesAt = closesAtOf(draft, now, timezone);
  if (!closesAt || Object.keys(draftErrors(draft, now, timezone)).length > 0) return null;
  const details = draft.details.trim();
  return {
    title: draft.title.trim(),
    question: draft.question.trim(),
    ...(details ? { details } : {}),
    answerType: draft.answerType,
    ...(draft.answerType === "text" ? {} : { options: draft.options.map((o) => o.trim()) }),
    closesAt,
    teamIds: draft.teamIds,
    resultsVisibility: draft.playersSeeResults ? "respondents" : "staff",
    autoRemind: draft.autoRemind,
  };
}

export const teamPollsHref = (clubSlug: string, rest = "") => `/public/${clubSlug}/sondages${rest}`;
