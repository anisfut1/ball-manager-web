"use client";

import { useEffect, useState } from "react";
import { getMemberTableLeaderboard, getTableLeaderboard, type TableLeaderboardDto } from "@/lib/api/publicTables";

/** Podium de la page : bloc secondaire, lu à part. `undefined` : en cours ; `null` : en panne. Sans jeton : la version réduite des visiteurs. */
export function useLeaderboard(clubSlug: string, token: string | null): TableLeaderboardDto | null | undefined {
  const [board, setBoard] = useState<TableLeaderboardDto | null | undefined>();
  useEffect(() => {
    let cancelled = false;
    (token ? getMemberTableLeaderboard(clubSlug, token) : getTableLeaderboard(clubSlug)).then((result) => !cancelled && setBoard(result)).catch(() => !cancelled && setBoard(null));
    return () => {
      cancelled = true;
    };
  }, [clubSlug, token]);
  return board;
}
