"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { ActionStatus, type ActionStatusValue } from "@/components/ui/ActionStatus";
import { Button } from "@/components/ui/Button";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { isQueuedForClubComputer } from "@/lib/api/integrations";

/** Relit toutes les dérogations sur FBI. Mise en file, la demande est une information, pas une erreur. */
export function CheckDerogationsButton({ clubId }: { clubId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<ActionStatusValue | null>(null);

  function handleClick() {
    startTransition(async () => {
      setStatus({ kind: "pending", text: "Vérification en cours…" });
      try {
        const { derogationsFound: found } = await browserApi.integrations.checkAllDerogations(clubId);
        setStatus({ kind: "success", text: `${found} dérogation${found > 1 ? "s" : ""} trouvée${found > 1 ? "s" : ""} sur FBI.` });
      } catch (error) {
        if (isQueuedForClubComputer(error)) setStatus({ kind: "info", text: error.message });
        else setStatus({ kind: "error", text: error instanceof ApiError ? error.message : "Vérification impossible. Réessayez." });
      }
      router.refresh();
    });
  }

  return (
    <div className="flex max-w-sm flex-col items-start gap-2 md:items-end">
      <Button variant="secondary" icon={<RefreshCw />} loading={isPending} onClick={handleClick}>
        Vérifier sur FBI
      </Button>
      <ActionStatus status={status} />
    </div>
  );
}
