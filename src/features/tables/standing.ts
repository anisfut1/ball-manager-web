import type { TableLeaderboardDto, TableLeaderboardEntryDto } from "@/lib/api/publicTables";

type Board = Pick<TableLeaderboardDto, "entries">;

/** La ligne d'une personne ; `null` : aucune table tenue cette saison. */
export const standingOf = (board: Board, licencieId: string): TableLeaderboardEntryDto | null => board.entries.find((e) => e.licencie.id === licencieId) ?? null;

/** « 4e du club ». En tête : la place, pour ne pas accorder à la personne. */
export const clubRank = (rank: number): string => (rank === 1 ? "1re place du club" : `${rank}e du club`);
