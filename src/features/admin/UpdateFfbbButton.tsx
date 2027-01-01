"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionStatus, type ActionStatusValue } from "@/components/ui/ActionStatus";
import { Button } from "@/components/ui/Button";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError, mayHaveSucceeded } from "@/lib/api/errors";

/** Demande une mise à jour FFBB tout de suite : elle peut durer quelques minutes. Un échec n'est jamais annoncé comme réussi. */
export function UpdateFfbbButton({ clubId }: { clubId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<ActionStatusValue | null>(null);

  function update() {
    startTransition(async () => {
      setStatus({ kind: "pending", text: "Mise à jour en cours, jusqu'à quelques minutes…" });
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
          mayHaveSucceeded(error)
            ? { kind: "info", text: "Pas de réponse pour l'instant. La mise à jour continue peut-être : regardez « Dernières mises à jour » dans quelques minutes." }
            : { kind: "error", text: error instanceof ApiError ? error.message : "Mise à jour impossible. Réessayez." },
        );
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <Button size="lg" onClick={update} loading={pending}>
        Mettre à jour maintenant
      </Button>
      <ActionStatus status={status} />
    </div>
  );
}
