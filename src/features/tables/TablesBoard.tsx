"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Toast } from "@/components/ui/Toast";
import type { TableAssignmentsForMatchDto } from "@/lib/api/tables";
import { TableMatchPosts } from "./TableMatchPosts";
import { TablesWeeks } from "./TablesWeeks";
import { clubTablesClient } from "./tables-client";

/**
 * Tables de marque de l'espace club : message de confirmation et
 * `router.refresh()` après chaque changement, pour que les comptes restent
 * ceux du serveur, jamais une mise à jour locale qui divergerait.
 */
export function TablesBoard({ clubId, matches, timezone, currentSaturday }: { clubId: string; matches: TableAssignmentsForMatchDto[]; timezone: string; currentSaturday: string }) {
  const router = useRouter();
  const [toast, setToast] = useState<string | null>(null);
  const client = useMemo(() => clubTablesClient(clubId), [clubId]);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timeout);
  }, [toast]);

  function handleChanged(message: string) {
    setToast(message);
    router.refresh();
  }

  return (
    <>
      {toast ? <Toast message={toast} /> : null}
      <TablesWeeks matches={matches} timezone={timezone} currentSaturday={currentSaturday} canManage renderPosts={(match) => <TableMatchPosts client={client} match={match} onChanged={handleChanged} onStale={() => router.refresh()} />} />
    </>
  );
}
