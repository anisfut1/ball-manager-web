/**
 * Statuts e-Marque regroupés par ce qu'ils demandent à l'administrateur.
 * « Non concerné » n'attend rien et n'est pas compté ; le détail par match est
 * dans l'onglet Stats.
 */
export const EMARQUE_GROUPS = [
  { key: "imported", label: "Stats importées", dot: "bg-success", statuses: ["imported"] },
  { key: "waiting", label: "En attente", dot: "bg-info", statuses: ["pending", "waiting_for_emarque", "discovered", "downloading", "downloaded", "parsing", "received"] },
  { key: "toCheck", label: "À vérifier", dot: "bg-warning", statuses: ["error", "needs_review"] },
  { key: "missing", label: "Sans feuille", dot: "bg-subtle", statuses: ["not_available"] },
] as const;

export type EmarqueGroupKey = (typeof EMARQUE_GROUPS)[number]["key"];

export function countEmarqueGroups(statuses: readonly string[]): Record<EmarqueGroupKey, number> {
  const counts: Record<EmarqueGroupKey, number> = { imported: 0, waiting: 0, toCheck: 0, missing: 0 };
  for (const status of statuses) {
    const group = EMARQUE_GROUPS.find((g) => (g.statuses as readonly string[]).includes(status));
    if (group) counts[group.key] += 1;
  }
  return counts;
}
