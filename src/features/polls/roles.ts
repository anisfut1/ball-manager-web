import type { ClubRole } from "@/lib/permissions/roles";

/** Gestion des sondages du club : mêmes rôles que ball-manager-back (`club_admin` ou `correspondant_club`). */
export const POLL_MANAGER_ROLES: readonly ClubRole[] = ["club_admin", "correspondant_club"];
