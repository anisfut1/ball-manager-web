import type { TableLeaderboardDto, TableLeaderboardEntryDto } from "@/lib/api/publicTables";

type Board = Pick<TableLeaderboardDto, "entries">;

/** La ligne d'une personne ; `null` : aucune table tenue cette saison. */
export const standingOf = (board: Board, licencieId: string): TableLeaderboardEntryDto | null => board.entries.find((e) => e.licencie.id === licencieId) ?? null;

/** « 4e du club ». En tête : la place, pour ne pas accorder à la personne. */
export const clubRank = (rank: number): string => (rank === 1 ? "1re place du club" : `${rank}e du club`);

/** « À 2 tables du podium » : l'écart avec la 3e place, jamais un chiffre inventé. `null` : il reste une place sur le podium, à prendre. */
export function podiumGap(board: Board, licencieId: string): string | null {
  const mine = standingOf(board, licencieId);
  if (mine && mine.rank <= 3) return "Sur le podium";
  const third = board.entries[2];
  if (!third) return null;
  const gap = third.done - (mine?.done ?? 0);
  return `À ${gap} table${gap > 1 ? "s" : ""} du podium`;
}
