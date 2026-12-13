"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";

/** Brouillon : modifier ou supprimer (avec confirmation). */
export function DraftActions({ clubSlug, pollId, remove }: { clubSlug: string; pollId: string; remove: (pollId: string) => Promise<void> }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onDelete() {
    if (!(await confirm({ title: "Supprimer ce brouillon ?", description: "Le brouillon sera supprimé définitivement.", confirmLabel: "Supprimer", destructive: true }))) return;
    setBusy(true);
    setError(null);
    try {
      await remove(pollId);
      router.push(`/c/${clubSlug}/sondages`);
    } catch {
      setError("La suppression a échoué. Réessayez dans un instant.");
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ButtonLink href={`/c/${clubSlug}/sondages/${pollId}/modifier`} variant="secondary">
        Modifier
      </ButtonLink>
      <Button variant="danger-ghost" icon={<Trash2 />} loading={busy} onClick={onDelete}>
        Supprimer
      </Button>
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {confirmDialog}
    </div>
  );
}
