"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { TeamDto } from "@/lib/api/clubs";
import { isCoachWithoutTeam, rolesOf, sameRoles, type PublicRoles } from "./public-roles";
import { RolesFields } from "./RolesFields";

/** Question posée avant de donner tous les droits à quelqu'un (liste, fiche, ajout). */
export const adminConfirmation = (name: string) => ({
  title: `Donner tous les droits à ${name} ?`,
  description: "Cette personne pourra tout gérer dans l'espace public et l'app : équipes, convocations, tables de marque et dérogations.",
  confirmLabel: "Nommer admin",
});

/**
 * Rôles d'une personne (plan 28) : rien n'est enregistré avant « Enregistrer »,
 * un coach a au moins une équipe, et nommer un admin demande confirmation.
 * À monter seulement quand il est ouvert : il part des rôles du moment.
 */
export function RolesSheet({ clubId, licencieId, name, roles, teams, onClose, onSaved }: { clubId: string; licencieId: string; name: string; roles: PublicRoles; teams: TeamDto[]; onClose: () => void; onSaved: (roles: PublicRoles) => void }) {
  const [initial] = useState(() => rolesOf(roles));
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function save() {
    if (value.publicAdmin && !initial.publicAdmin) {
      setConfirming(true);
      const ok = await confirm(adminConfirmation(name));
      setConfirming(false);
      if (!ok) return;
    }
    setSaving(true);
    setError(null);
    try {
      await browserApi.licencies.updateProfile(clubId, licencieId, value);
      onSaved(value);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Modification des rôles impossible.");
      setSaving(false);
    }
  }

  return (
    <>
      <Sheet
        open
        // Échap pendant la confirmation ne ferme que la confirmation.
        onClose={() => (confirming || saving ? undefined : onClose())}
        title={`Rôles : ${name}`}
        description="Ce que cette personne peut faire dans l'espace public et l'app"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose} disabled={saving}>
              Annuler
            </Button>
            <Button variant="primary" icon={<Save />} loading={saving} disabled={sameRoles(value, initial) || isCoachWithoutTeam(value, teams)} onClick={() => void save()}>
              Enregistrer
            </Button>
          </div>
        }
      >
        {error ? (
          <Notice tone="danger" live>
            {error}
          </Notice>
        ) : null}
        <RolesFields value={value} onChange={setValue} teams={teams} />
      </Sheet>
      {confirmDialog}
    </>
  );
}
