"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { ActionStatus, type ActionStatusValue } from "@/components/ui/ActionStatus";
import { Button } from "@/components/ui/Button";
import type { DerogationListItemDto } from "@/lib/api/derogations";
import { DerogationsList } from "./DerogationsList";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { isQueuedForClubComputer } from "@/lib/api/integrations";
import { derogationsCheckSummary } from "./derogations-check";

/** Relit toutes les dérogations sur FBI. Mise en file, la demande est une information, pas une erreur. */
export function ClubDerogations({ clubId, clubSlug, derogations }: { clubId: string; clubSlug: string; derogations: DerogationListItemDto[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<ActionStatusValue | null>(null);

  function handleClick() {
    startTransition(async () => {
      setStatus({ kind: "pending", text: `Vérification en cours depuis ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}…` });
      try {
        setStatus({ kind: "success", text: derogationsCheckSummary(await browserApi.integrations.checkAllDerogations(clubId)) });
      } catch (error) {
        if (isQueuedForClubComputer(error)) setStatus({ kind: "info", text: error.message });
        else setStatus({ kind: "error", text: error instanceof ApiError ? error.message : "Vérification impossible. Réessayez." });
      }
      router.refresh();
    });
  }

  return (
    <DerogationsList
      clubId={clubId}
      matchBasePath={`/c/${clubSlug}/matchs`}
      derogations={derogations}
      notice={<ActionStatus status={status} />}
      action={
        <Button size="lg" className="bg-surface-raised hover:bg-surface-hover md:ml-auto md:min-h-[46px]" icon={isPending ? undefined : <RefreshCw className="max-md:hidden" />} loading={isPending} onClick={handleClick}>
          <span>
            Vérifier <span className="max-md:sr-only">sur FBI</span>
          </span>
        </Button>
      }
    />
  );
}
