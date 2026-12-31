"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { derogationClient, type DerogationSource } from "./client";

/**
 * Suppression DÉFINITIVE d'une demande interne terminée ou annulée (retour du
 * club, 2026-10-08 : "les demandes terminées, faut les archiver voire
 * supprimer avec bouton supprimer"). Coordinateur / admin ; le serveur
 * revérifie. Ne touche jamais la dérogation officielle FBI.
 */
export function DeleteRequestButton({ source, requestId, title, onDeleted }: { source: DerogationSource; requestId: string; /** « U13 F contre AS du Moulin » : dit de quelle demande on parle. */ title: string; onDeleted?: (id: string) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function remove() {
    if (!(await confirm({ title: "Supprimer cette demande ?", description: `${title} : la demande et sa conversation sont supprimées définitivement. La dérogation officielle FBI ne change pas.`, confirmLabel: "Supprimer la demande", destructive: true }))) return;
    setBusy(true);
    setError(null);
    try {
      await derogationClient(source).remove(requestId);
      if (onDeleted) onDeleted(requestId);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="flex items-center gap-2">
      <Button variant="danger-ghost" size="sm" className="h-11" aria-label={`Supprimer la demande ${title}`} icon={<Trash2 />} loading={busy} onClick={remove}>
        Supprimer
      </Button>
      {error ? <span className="type-meta text-danger">{error}</span> : null}
      {confirmDialog}
    </span>
  );
}
