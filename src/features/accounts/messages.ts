import { ApiError } from "@/lib/api/errors";

/**
 * Message affiché pour une erreur de l'espace compte. Un lien sans preuve (`request`)
 * ne permet pas d'inviter un proche : le back répond 403 `LINK_REQUIRES_CLUB_VALIDATION`
 * (la source du lien n'est pas exposée au client, le bouton reste donc visible).
 */
export function accountErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.code === "LINK_REQUIRES_CLUB_VALIDATION") return "Ce rattachement doit d'abord être validé par le club pour inviter un proche.";
  return err instanceof ApiError && err.status < 500 ? err.message : "Impossible pour le moment. Réessaie dans un instant.";
}
