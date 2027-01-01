"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ActionStatusValue } from "@/components/ui/ActionStatus";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError, mayHaveSucceeded } from "@/lib/api/errors";

const LATER = "regardez « Dernières mises à jour » dans quelques minutes.";

/**
 * Mise à jour FFBB demandée tout de suite : elle peut durer quelques minutes. L'état vit avec la page, pas avec le
 * panneau : fermé puis rouvert, il dit encore où on en est. Un échec n'est jamais annoncé comme réussi, ni l'inverse.
 */
export function useFfbbUpdate(clubId: string) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<ActionStatusValue | null>(null);

  function update() {
    // Hors de la transition : React garderait ce message jusqu'à la fin de l'envoi.
    setStatus({ kind: "pending", text: "Mise à jour en cours, jusqu'à quelques minutes…" });
    startTransition(async () => {
      try {
        const { status: result } = await browserApi.integrations.triggerFfbbSync(clubId);
        setStatus(
          result === "error"
            ? { kind: "error", text: "La mise à jour a échoué. Le détail est dans « Dernières mises à jour »." }
            : result === "partial"
              ? { kind: "info", text: "Mise à jour partielle. Le détail est dans « Dernières mises à jour »." }
              : { kind: "success", text: "Calendrier à jour" },
        );
      } catch (error) {
        setStatus(
          error instanceof ApiError && error.code === "FFBB_SYNC_DELEGATED_TO_LOCAL_WORKER"
            ? { kind: "info", text: `L'ordinateur du club s'en charge : ${LATER}` }
            : error instanceof ApiError && error.code === "FFBB_SYNC_ALREADY_RUNNING"
              ? { kind: "info", text: `Une mise à jour est déjà en cours : ${LATER}` }
              : mayHaveSucceeded(error)
                ? { kind: "info", text: `Pas de réponse pour l'instant. La mise à jour continue peut-être : ${LATER}` }
                : { kind: "error", text: error instanceof ApiError ? error.message : "Mise à jour impossible. Réessayez." },
        );
      }
      router.refresh();
    });
  }
  return { update, pending, status };
}
