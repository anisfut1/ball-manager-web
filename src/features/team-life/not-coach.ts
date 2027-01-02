import { ApiError } from "@/lib/api/client";

/** Pas coach de cette équipe (403), match sans équipe (409), lien absent ou introuvable : rien à montrer à cette personne. */
export function isNotCoach(err: unknown): boolean {
  return err instanceof ApiError && (err.isUnauthorized || [400, 403, 404, 409].includes(err.status));
}
