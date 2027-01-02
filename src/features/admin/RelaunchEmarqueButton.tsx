"use client";

import { useState, useTransition } from "react";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";

/**
 * Relance la récupération de la feuille e-Marque d'un match : relue si elle est déjà téléchargée, sinon cherchée
 * de nouveau sur FBI pendant 7 jours. La page n'est pas rechargée : le match changerait de groupe et la confirmation disparaîtrait.
 */
export function RelaunchEmarqueButton({ clubId, matchId, title, published = false }: { clubId: string; matchId: string; title: string; /** Statistiques déjà visibles : elles disparaissent le temps d'être relues, on demande. */ published?: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  async function handleClick() {
    if (published && !(await confirm({ title: "Relire cette feuille ?", description: `Les statistiques de ${title} ne seront plus affichées tant que la feuille n'est pas relue.`, confirmLabel: "Relancer la lecture" }))) return;
    setError(null);
    startTransition(async () => {
      try {
        await browserApi.emarqueTracking.relaunch(clubId, matchId);
        setDone(true);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Relance impossible. Réessayez.");
      }
    });
  }

  return (
    <div className="flex flex-1 flex-col gap-2 md:flex-none">
      <Button onClick={() => void handleClick()} loading={isPending} disabled={done} aria-label={`${done ? "Relancé" : "Relancer"}, ${title}`}>
        {done ? "Relancé" : "Relancer"}
      </Button>
      {done ? <FormMessage tone="success">Relance enregistrée. La feuille sera relue ou cherchée de nouveau dans les prochaines heures.</FormMessage> : null}
      {confirmDialog}
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
    </div>
  );
}
