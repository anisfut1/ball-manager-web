"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";

/** Lance l'action, puis recharge la liste ; garde le message de l'API en cas de refus. */
function useIssueAction(action: () => Promise<unknown>) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = () => {
    setError(null);
    startTransition(async () => {
      try {
        await action();
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Action impossible. Réessayez.");
      }
    });
  };
  return { run, pending, message: error ? <FormMessage tone="danger">{error}</FormMessage> : null };
}

/** Retire une anomalie de la liste. Elle revient si la situation change, et reste dans « Retirées ». */
export function DismissIssueButton({ clubId, issueKey, title }: { clubId: string; issueKey: string; title: string }) {
  const { run, pending, message } = useIssueAction(() => browserApi.issues.dismiss(clubId, issueKey));
  return (
    <div className="flex flex-col items-end gap-1.5">
      <Button variant="ghost" size="sm" onClick={run} loading={pending} icon={<X />} aria-label={`Retirer : ${title}`}>
        Retirer
      </Button>
      {message}
    </div>
  );
}

export function RestoreIssueButton({ clubId, issueKey, title }: { clubId: string; issueKey: string; title: string }) {
  const { run, pending, message } = useIssueAction(() => browserApi.issues.restore(clubId, issueKey));
  return (
    <div className="flex flex-col items-end gap-1.5">
      <Button variant="secondary" size="sm" onClick={run} loading={pending} icon={<Undo2 />} aria-label={`Remettre : ${title}`}>
        Remettre
      </Button>
      {message}
    </div>
  );
}

/** Publie les statistiques d'une feuille qui n'a pas passé les contrôles. */
export function PublishSheetButton({ clubId, matchId, title }: { clubId: string; matchId: string; title: string }) {
  const { run, pending, message } = useIssueAction(() => browserApi.issues.resolve(clubId, matchId));
  const [confirm, confirmDialog] = useConfirm();

  async function handleClick() {
    const ok = await confirm({ title: `Publier la feuille ${title} ?`, description: "Les statistiques seront visibles par tout le club, telles qu'elles ont été lues.", confirmLabel: "Publier" });
    if (ok) run();
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      {confirmDialog}
      <Button variant="secondary" size="sm" onClick={() => void handleClick()} loading={pending}>
        Publier quand même
      </Button>
      {message}
    </div>
  );
}
