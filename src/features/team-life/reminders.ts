import { ApiError } from "@/lib/api/client";
import type { ReminderStatusDto } from "@/lib/api/teamLife";
import { formatDateTime } from "@/features/polls/format";

/** Message facultatif d'une relance (lu sur l'accueil des personnes relancées ; la notification reste générique). */
export const MAX_REMIND_MESSAGE = 300;

type Quota = Pick<ReminderStatusDto, "used" | "max" | "nextAllowedAt">;

/** Libellé du bouton désactivé, ou `null` si une relance est possible maintenant. */
export function blockedLabel(quota: Quota, now: Date, timezone: string): string | null {
  if (quota.used >= quota.max) return `Limite de ${quota.max} relances atteinte`;
  if (quota.nextAllowedAt && Date.parse(quota.nextAllowedAt) > now.getTime()) return `Prochaine relance le ${formatDateTime(quota.nextAllowedAt, timezone)}`;
  return null;
}

/** Erreurs d'une relance (match ou entraînement) en phrases ; `nextAllowedAt` : date de `error.details` pour REMIND_TOO_SOON. */
export function remindFailure(error: unknown, timezone: string): { message: string; nextAllowedAt: string | null } {
  if (error instanceof ApiError) {
    const next = typeof error.details?.nextAllowedAt === "string" ? error.details.nextAllowedAt : null;
    switch (error.code) {
      case "REMIND_TOO_SOON":
        return { message: next ? `Tu as déjà relancé récemment. Prochaine relance possible le ${formatDateTime(next, timezone)}.` : "Tu as déjà relancé récemment. Réessaie dans quelques heures.", nextAllowedAt: next };
      case "REMIND_LIMIT_REACHED":
        return { message: "La limite de relances est atteinte.", nextAllowedAt: null };
      case "NOTHING_TO_REMIND":
        return { message: "Personne à relancer : tout le monde a répondu.", nextAllowedAt: null };
      case "MATCH_CLOSED":
        return { message: "Le match est passé ou annulé : plus de relance possible.", nextAllowedAt: null };
      case "TRAINING_CLOSED":
        return { message: "La séance est passée ou annulée : plus de relance possible.", nextAllowedAt: null };
    }
  }
  return { message: "Relance impossible pour le moment. Réessaie dans un instant.", nextAllowedAt: null };
}
