"use client";

import { useState, useTransition } from "react";
import { RotateCw } from "lucide-react";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/Field";

/**
 * Relance la récupération de la feuille e-Marque d'un match : relue si elle est déjà téléchargée, sinon cherchée
 * de nouveau sur FBI pendant 7 jours. La page n'est pas rechargée : le match changerait de groupe et la confirmation disparaîtrait.
 */
export function RelaunchEmarqueButton({ clubId, matchId }: { clubId: string; matchId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function handleClick() {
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
    <div className="flex flex-col items-start gap-1.5">
      <Button variant="secondary" size="sm" onClick={handleClick} loading={isPending} disabled={done} icon={<RotateCw />}>
        {done ? "Relancé" : "Relancer"}
      </Button>
      {done ? <FormMessage tone="success">Relance enregistrée. La feuille sera relue ou cherchée de nouveau dans les prochaines heures.</FormMessage> : null}
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
    </div>
  );
}
