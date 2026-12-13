"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";

/** Suppression définitive d'un sondage envoyé ou clos, avec confirmation. Retour à la liste du même `scope`. */
export function DeletePollAction({ clubSlug, pollId, scope, answered, remove }: { clubSlug: string; pollId: string; scope: "club" | "team"; answered: number; remove: (pollId: string) => Promise<void> }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onDelete() {
    const description = `Ses ${answered} ${answered > 1 ? "réponses" : "réponse"} et son historique de relances seront effacés. Cette action est irréversible.`;
    if (!(await confirm({ title: "Supprimer définitivement ce sondage ?", description, confirmLabel: "Supprimer", destructive: true }))) return;
    setBusy(true);
    setError(null);
    try {
      await remove(pollId);
      router.push(`/c/${clubSlug}/sondages?scope=${scope}&deleted=1`);
    } catch {
      setError("La suppression a échoué. Réessayez dans un instant.");
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="danger-ghost" icon={<Trash2 />} loading={busy} onClick={onDelete}>
        Supprimer
      </Button>
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {confirmDialog}
    </>
  );
}
