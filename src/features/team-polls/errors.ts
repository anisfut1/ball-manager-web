import { ApiError } from "@/lib/api/errors";
import { formatDateTime } from "@/features/polls/format";

const RETRY = "Vérifie ta connexion, puis réessaie.";

/** Messages des coachs (tutoiement) pour les refus connus de l'API. */
const MESSAGES: Record<string, string> = {
  NOT_TEAM_COACH: "Tu ne coaches pas toutes ces équipes.",
  UNKNOWN_TEAM: "Une des équipes choisies n'existe plus. Recharge la page.",
  POLL_EMPTY_AUDIENCE: "Personne ne peut voir ce sondage : aucun joueur de ces équipes n'a encore de compte ou de lien.",
  CLOSES_AT_PAST: "Choisis une date dans le futur.",
  POLL_CLOSES_AT_PAST: "Choisis une date dans le futur.",
  POLL_CLOSES_AT_REQUIRED: "La date de fin d'origine est passée : choisis une nouvelle date.",
  POLL_ALREADY_OPEN: "Ce sondage est déjà ouvert. Recharge la page.",
  POLL_ALREADY_CLOSED: "Ce sondage est déjà clos.",
  POLL_NOT_FOUND: "Ce sondage n'existe plus.",
  SESSION_EXPIRED: "Ta session a expiré : reconnecte-toi.",
};

export function teamPollError(error: unknown, action: string): string {
  if (error instanceof ApiError) {
    // Limite de sondages ouverts : l'API donne le nombre, on garde sa phrase.
    if (error.code === "TOO_MANY_OPEN_TEAM_POLLS" && error.message) return error.message;
    const known = MESSAGES[error.code];
    if (known) return known;
  }
  return `${action} ${RETRY}`;
}

/** Relance refusée : même contrat que `remindError` de l'espace club, en tutoyant. */
export function teamRemindError(error: unknown, timezone: string): { message: string; nextAllowedAt: string | null } {
  const code = error instanceof ApiError ? error.code : null;
  const next = error instanceof ApiError && typeof error.details?.nextAllowedAt === "string" ? error.details.nextAllowedAt : null;
  if (code === "REMIND_TOO_SOON") return { message: next ? `Une relance est déjà partie récemment. Prochaine possible le ${formatDateTime(next, timezone)}.` : "Une relance est déjà partie récemment. Réessaie dans quelques heures.", nextAllowedAt: next };
  if (code === "REMIND_LIMIT_REACHED") return { message: "La limite de relances est atteinte pour ce sondage.", nextAllowedAt: null };
  if (code === "NOTHING_TO_REMIND") return { message: "Personne à relancer : tous les joignables ont répondu.", nextAllowedAt: null };
  if (code === "POLL_CLOSED") return { message: "Ce sondage est clos : tu ne peux plus relancer.", nextAllowedAt: null };
  return { message: teamPollError(error, "La relance n'est pas partie."), nextAllowedAt: null };
}
