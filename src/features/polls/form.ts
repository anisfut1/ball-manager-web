import { ApiError, mayHaveSucceeded } from "@/lib/api/errors";
import type { CreatePollDto, PollAnswerType, PollAudienceDto, PollAudienceGroup, PollAudienceType, PollCategoryDto, PollDto, PollGroupDto, PollResultsVisibility } from "@/lib/api/polls";
import { dateKeyOf, timeOf } from "@/features/team-life/labels";
import { zonedIso } from "@/features/derogation-requests/labels";

export const MAX_TITLE = 80;
export const MAX_QUESTION = 200;
export const MAX_DETAILS = 1000;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 20;

/** Type d'audience que le formulaire sait produire : l'ancien « staff » n'est plus proposé ni envoyé. */
export type FormAudienceType = Exclude<PollAudienceType, "staff">;

export interface PollFormState {
  title: string;
  question: string;
  details: string;
  answerType: PollAnswerType;
  options: string[];
  audienceType: FormAudienceType;
  categories: (string | null)[];
  groups: PollAudienceGroup[];
  teamIds: string[];
  /** Brouillon ouvert avec l'ancienne audience « staff » : converti en Staff + Coachs (bandeau d'information). */
  convertedFromStaff: boolean;
  /** « AAAA-MM-JJ » et « HH:MM » au fuseau du club. */
  closeDate: string;
  closeTime: string;
  resultsVisibility: PollResultsVisibility;
  autoRemind: boolean;
}

export type FieldName = "title" | "question" | "details" | "options" | "audience" | "closesAt" | "action";
export type FieldErrors = Partial<Record<FieldName, string>>;

/** Première étape sur téléphone : tout sauf les destinataires. */
export const QUESTION_FIELDS: readonly FieldName[] = ["title", "question", "details", "options", "closesAt"];

/** Date de fin proposée par défaut : dans 7 jours, 20:00 (heure du club). */
export function defaultCloseDate(now: Date, timezone: string): { closeDate: string; closeTime: string } {
  return { closeDate: dateKeyOf(new Date(now.getTime() + 7 * 86_400_000).toISOString(), timezone), closeTime: "20:00" };
}

export function emptyForm(now: Date, timezone: string): PollFormState {
  return { title: "", question: "", details: "", answerType: "single", options: ["", ""], audienceType: "all", categories: [], groups: [], teamIds: [], convertedFromStaff: false, ...defaultCloseDate(now, timezone), resultsVisibility: "staff", autoRemind: true };
}

/** Staff + Coachs : même population que l'ancienne audience « staff » (admins, coordinateurs et coachs). */
export const LEGACY_STAFF_GROUPS: PollAudienceGroup[] = ["staff", "coaches"];

export function formFromPoll(poll: PollDto, timezone: string): PollFormState {
  const legacyStaff = poll.audience.type === "staff";
  return {
    title: poll.title ?? "",
    question: poll.question,
    details: poll.details ?? "",
    answerType: poll.answerType,
    options: poll.answerType === "text" ? ["", ""] : poll.options.map((o) => o.label),
    audienceType: poll.audience.type === "staff" ? "categories" : poll.audience.type,
    categories: legacyStaff ? [] : poll.audience.categories,
    groups: legacyStaff ? [...LEGACY_STAFF_GROUPS] : (poll.audience.groups ?? []),
    teamIds: poll.audience.teamIds,
    convertedFromStaff: legacyStaff,
    closeDate: dateKeyOf(poll.closesAt, timezone),
    closeTime: timeOf(poll.closesAt, timezone),
    resultsVisibility: poll.resultsVisibility,
    autoRemind: poll.autoRemind,
  };
}

/** Audience envoyée au back ; `null` tant qu'elle est incomplète. `groups` n'est envoyé qu'avec « categories ». */
export function audienceOf(form: Pick<PollFormState, "audienceType" | "categories" | "groups" | "teamIds">): PollAudienceDto | null {
  if (form.audienceType === "categories") return form.categories.length || form.groups.length ? { type: "categories", categories: form.categories, groups: form.groups } : null;
  if (form.audienceType === "teams") return form.teamIds.length ? { type: "teams", teamIds: form.teamIds } : null;
  return { type: form.audienceType };
}

/** Libellés choisis : rognés, ni vides ni en double (casse ignorée), 2 à 20. `null` si tout va bien. */
export function optionsError(answerType: PollAnswerType, options: readonly string[]): string | null {
  if (answerType === "text") return null;
  const labels = options.map((o) => o.trim());
  if (labels.some((l) => l === "")) return "Un choix est vide.";
  if (new Set(labels.map((l) => l.toLocaleLowerCase("fr"))).size !== labels.length) return "Deux choix sont identiques.";
  if (labels.length < MIN_OPTIONS) return `Il faut au moins ${MIN_OPTIONS} choix.`;
  if (labels.length > MAX_OPTIONS) return `${MAX_OPTIONS} choix au plus.`;
  return null;
}

export function validate(form: PollFormState): FieldErrors {
  const errors: FieldErrors = {};
  const title = form.title.trim();
  if (!title) errors.title = "Donnez un titre au sondage.";
  else if (title.length > MAX_TITLE) errors.title = `Le titre fait ${MAX_TITLE} caractères au plus.`;
  const question = form.question.trim();
  if (!question) errors.question = "Écrivez la question.";
  else if (question.length > MAX_QUESTION) errors.question = `${MAX_QUESTION} caractères au plus.`;
  if (form.details.length > MAX_DETAILS) errors.details = `${MAX_DETAILS} caractères au plus.`;
  const options = optionsError(form.answerType, form.options);
  if (options) errors.options = options;
  if (!audienceOf(form)) errors.audience = form.audienceType === "teams" ? "Choisissez au moins une équipe." : "Choisissez au moins une catégorie ou un groupe.";
  if (!form.closeDate || !form.closeTime) errors.closesAt = "Indiquez la date et l'heure de fin.";
  return errors;
}

/** Corps de création ou de modification ; la date-heure murale du club devient un instant ISO. */
export function toPollBody(form: PollFormState, timezone: string): CreatePollDto {
  const audience = audienceOf(form);
  if (!audience) throw new Error("Audience incomplète");
  return {
    title: form.title.trim(),
    question: form.question.trim(),
    details: form.details.trim() || null,
    answerType: form.answerType,
    options: form.answerType === "text" ? [] : form.options.map((o) => o.trim()),
    closesAt: zonedIso(form.closeDate, form.closeTime, timezone),
    audience,
    resultsVisibility: form.resultsVisibility,
    autoRemind: form.autoRemind,
  };
}

const MESSAGES: Record<string, { field: FieldName; text: string }> = {
  POLL_TITLE_REQUIRED: { field: "title", text: "Donnez un titre au sondage." },
  CLOSES_AT_PAST: { field: "closesAt", text: "La date de fin doit être à venir." },
  POLL_CLOSES_AT_PAST: { field: "closesAt", text: "La date de fin est passée : choisissez-en une autre." },
  POLL_OPTIONS_INVALID: { field: "options", text: "Les choix ne sont pas valides : de 2 à 20, tous différents." },
  UNKNOWN_CATEGORY: { field: "audience", text: "Une des catégories choisies n'existe plus. Rechargez la page." },
  AUDIENCE_EMPTY: { field: "audience", text: "Cette sélection ne contient personne." },
  AUDIENCE_INVALID: { field: "audience", text: "Cette sélection de destinataires n'est pas valide." },
  UNKNOWN_TEAM: { field: "audience", text: "Une des équipes choisies n'existe plus. Rechargez la page." },
  POLL_EMPTY_AUDIENCE: { field: "action", text: "Personne ne peut voir ce sondage : aucune personne choisie n'a de compte. Changez les destinataires." },
  POLL_ALREADY_SENT: { field: "action", text: "Ce sondage est déjà envoyé : il ne peut plus être modifié." },
};

/** Erreur du back traduite en phrase, rattachée au champ ou à l'action concernés. */
export function toFieldError(error: unknown): FieldErrors {
  if (error instanceof ApiError) {
    const known = MESSAGES[error.code];
    if (known) return { [known.field]: known.text };
  }
  return { action: mayHaveSucceeded(error) ? "Pas de réponse. C'est peut-être déjà enregistré : vérifiez dans Sondages avant de recommencer." : "Le sondage n'a pas pu être enregistré. Réessayez dans un instant." };
}

/** Résumé de la sélection d'audience : nombre de choix et libellé (groupes d'abord, puis catégories dans l'ordre de l'API). */
export function audienceSummary(
  form: Pick<PollFormState, "audienceType" | "categories" | "groups" | "teamIds">,
  categories: readonly PollCategoryDto[],
  groups: readonly PollGroupDto[],
  teams: readonly { id: string; name: string }[],
): { count: number; label: string } {
  if (form.audienceType === "teams") {
    const names = teams.filter((t) => form.teamIds.includes(t.id)).map((t) => t.name);
    return { count: form.teamIds.length, label: names.join(", ") };
  }
  if (form.audienceType !== "categories") return { count: 0, label: "" };
  const labels = [
    ...groups.filter((g) => form.groups.includes(g.group)).map((g) => g.label),
    ...categories.filter((c) => form.categories.includes(c.category)).map((c) => c.label),
  ];
  return { count: form.groups.length + form.categories.length, label: labels.join(", ") };
}
