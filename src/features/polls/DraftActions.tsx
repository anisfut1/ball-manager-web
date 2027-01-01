"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { browserApi } from "@/lib/api/browserClient";

/** Brouillon : continuer à l'écrire, ou le supprimer. */
export function DraftActions({ clubId, clubSlug, pollId, heading }: { clubId: string; clubSlug: string; pollId: string; heading: string }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!(await confirm({ title: `Supprimer « ${heading} » ?`, description: "Ce brouillon n'a été envoyé à personne. C'est définitif.", confirmLabel: "Supprimer le brouillon", destructive: true }))) return;
    setBusy(true);
    setError(null);
    try {
      await browserApi.polls.remove(clubId, pollId);
      router.push(`/c/${clubSlug}/sondages?deleted=1`);
      router.refresh();
    } catch {
      setError("Le brouillon n'a pas pu être supprimé. Réessayez dans un instant.");
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <ButtonLink href={`/c/${clubSlug}/sondages/${pollId}/modifier`} variant="primary" size="lg">
        Continuer et envoyer
      </ButtonLink>
      <Button variant="danger-ghost" size="lg" loading={busy} onClick={() => void remove()}>
        Supprimer le brouillon
      </Button>
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {confirmDialog}
    </div>
  );
}
