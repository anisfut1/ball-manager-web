import type { TableAssignmentRole } from "@/lib/api/tables";

/** Libellés FR des 4 rôles (§3 de la demande, REFEREE ajouté le 2026-09-28) — mêmes libellés que `ROLE_LABELS` côté ball-manager-back (table-suggestion-service.ts), capitalisés ici pour les titres d'UI. */
export const TABLE_ROLE_LABELS: Record<TableAssignmentRole, string> = {
  SCORER: "Marqueur",
  TIMEKEEPER: "Chronométreur",
  CLUB_DELEGATE: "Délégué de club",
  REFEREE: "Arbitre",
};

/** Titre du panneau où l'on choisit quelqu'un. */
export const TABLE_ROLE_QUESTIONS: Record<TableAssignmentRole, string> = {
  SCORER: "Qui tient la marque ?",
  TIMEKEEPER: "Qui chronomètre ?",
  CLUB_DELEGATE: "Qui est délégué de club ?",
  REFEREE: "Qui arbitre ?",
};

export const TABLE_ROLES: readonly TableAssignmentRole[] = ["SCORER", "TIMEKEEPER", "CLUB_DELEGATE", "REFEREE"];

/** « Marqueur 3 fois, chronométreur 1 fois ». */
export function roleTally(byRole: readonly { role: TableAssignmentRole; count: number }[]): string {
  const text = byRole.map((r) => `${TABLE_ROLE_LABELS[r.role].toLowerCase()} ${r.count} fois`).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Sous un visage, quatre de front : le nom entier est lu par les lecteurs d'écran. */
export const TABLE_ROLE_SHORT: Record<TableAssignmentRole, string> = { ...TABLE_ROLE_LABELS, TIMEKEEPER: "Chrono", CLUB_DELEGATE: "Délégué" };

/** Titre du panneau où un joueur ou un parent prend un poste. */
export const TABLE_ROLE_OFFERS: Record<TableAssignmentRole, string> = {
  SCORER: "Tenir la marque ?",
  TIMEKEEPER: "Tenir le chronomètre ?",
  CLUB_DELEGATE: "Être délégué de club ?",
  REFEREE: "Arbitrer ce match ?",
};
