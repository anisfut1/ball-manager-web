/** Ligne de l'effectif utile au résumé. `reachable` : `null` (ou absent) pour qui ne gère pas l'équipe. */
interface ReachRow {
  licencie: { firstName: string };
  isCoach: boolean;
  reachable?: boolean | null;
}

/** Au-delà, le nombre suffit : une liste de prénoms ne se lit plus. */
const MAX_NAMES = 5;

/** « Lina, Noa et Emma ». */
export const joinNames = (names: string[], max = Infinity) =>
  names.length <= 1 ? (names[0] ?? "") : names.length <= max ? `${names.slice(0, -1).join(", ")} et ${names.at(-1)}` : `${names.slice(0, max - 1).join(", ")} et ${names.length - max + 1} autres`;

/**
 * Qui n'a encore aucun accès ouvert (compte accepté ou appareil, plan 26).
 * `null` si la personne ne gère pas l'équipe, ou si l'équipe n'a pas de joueur.
 */
export function reachSummary(roster: readonly ReachRow[]): { title: string; detail: string | null } | null {
  const players = roster.filter((r) => !r.isCoach);
  if (players.length === 0 || players.some((r) => r.reachable == null)) return null;
  const missing = players.filter((r) => !r.reachable);
  if (missing.length === 0) return { title: "Tous les joueurs sont joignables", detail: null };
  const many = missing.length > 1;
  const who = missing.length > MAX_NAMES ? "Ils" : joinNames(missing.map((r) => r.licencie.firstName));
  return {
    title: many ? `${missing.length} joueurs pas encore connectés` : "1 joueur pas encore connecté",
    detail: `${who} ne ${many ? "voient" : "voit"} ni convocations ni sondages. Un administrateur du club peut ${many ? "leur" : "lui"} envoyer un accès.`,
  };
}
