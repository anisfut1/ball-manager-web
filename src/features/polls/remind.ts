import { ApiError } from "@/lib/api/client";
import type { Say } from "@/lib/ui/tone";
import { formatDateTime } from "./format";

export interface ReminderQuota {
  used: number;
  max: number;
  nextAllowedAt: string | null;
}

/** Libellé du bouton désactivé, ou `null` si une relance est possible maintenant. */
export function remindBlockedLabel(quota: ReminderQuota, now: Date, timezone: string): string | null {
  if (quota.used >= quota.max) return `Limite de ${quota.max} relances atteinte`;
  if (quota.nextAllowedAt && Date.parse(quota.nextAllowedAt) > now.getTime()) return `Prochaine relance le ${formatDateTime(quota.nextAllowedAt, timezone)}`;
  return null;
}

/** Erreurs 409 (et autres) de `POST /remind`, en phrases. `nextAllowedAt` : date de `error.details` pour REMIND_TOO_SOON. */
export function remindError(error: unknown, timezone: string, say: Say): { message: string; nextAllowedAt: string | null } {
  if (error instanceof ApiError) {
    const next = typeof error.details?.nextAllowedAt === "string" ? error.details.nextAllowedAt : null;
    switch (error.code) {
      case "REMIND_TOO_SOON":
        return { message: next ? `Une relance a déjà été envoyée récemment. Prochaine relance possible le ${formatDateTime(next, timezone)}.` : say("Une relance a déjà été envoyée récemment. Réessaie dans quelques heures.", "Une relance a déjà été envoyée récemment. Réessayez dans quelques heures."), nextAllowedAt: next };
      case "REMIND_LIMIT_REACHED":
        return { message: "La limite de relances est atteinte pour ce sondage.", nextAllowedAt: null };
      case "NOTHING_TO_REMIND":
        return { message: "Personne à relancer : tous les joignables ont répondu.", nextAllowedAt: null };
      case "POLL_CLOSED":
        return { message: "Ce sondage est clos : il n'est plus possible de relancer.", nextAllowedAt: null };
      case "POLL_NOT_SENT":
        return { message: "Ce sondage n'est pas encore envoyé.", nextAllowedAt: null };
    }
  }
  return { message: say("La relance n'est pas partie. Réessaie dans un instant.", "La relance n'est pas partie. Réessayez dans un instant."), nextAllowedAt: null };
}
