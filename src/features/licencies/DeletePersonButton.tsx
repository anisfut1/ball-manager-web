"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";

/** Supprimer une personne depuis sa fiche (admin) : même action que la corbeille de la liste, jamais sans confirmation. */
export function DeletePersonButton({ clubId, licencieId, name, backHref }: { clubId: string; licencieId: string; name: string; backHref: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function remove() {
    if (!(await confirm({ title: `Supprimer ${name} ?`, description: "La fiche et les accès de cette personne sont supprimés définitivement. Les feuilles de match déjà enregistrées ne changent pas.", confirmLabel: "Supprimer", destructive: true }))) return;
    setDeleting(true);
    setError(null);
    try {
      await browserApi.licencies.remove(clubId, licencieId);
      router.push(backHref);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Suppression impossible.");
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="danger-ghost" icon={<Trash2 />} loading={deleting} onClick={() => void remove()}>
        Supprimer cette personne
      </Button>
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {confirmDialog}
    </div>
  );
}
