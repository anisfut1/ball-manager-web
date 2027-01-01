"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { changedFields } from "@/lib/changed-fields";
import { LEAVE_QUESTION } from "@/lib/ui/leave-question";
import type { TeamDto } from "@/lib/api/clubs";
import { isCoachWithoutTeam, rolesOf, sameRoles, type PublicRoles } from "./public-roles";
import { PlayerTeamsField } from "./PlayerTeamsField";
import { normalizedTeams, playerTeamIds, type PlayerTeams } from "./player-teams";
import { RolesFields } from "./RolesFields";

/** Question posée avant de donner tous les droits à quelqu'un (liste, fiche, ajout). */
export const adminConfirmation = (name: string) => ({
  title: `Donner tous les droits à ${name} ?`,
  description: "Cette personne pourra tout gérer dans l'espace public et l'app : équipes, convocations, tables de marque et dérogations.",
  confirmLabel: "Nommer admin",
});

/**
 * Équipes et rôles d'une personne (plans 28 et 30) : rien n'est enregistré avant « Enregistrer »,
 * un coach a au moins une équipe, et nommer un admin demande confirmation.
 * À monter seulement quand il est ouvert : il part des rôles du moment.
 */
export function RolesSheet({ clubId, licencieId, name, roles, playing, teams, onClose, onSaved }: { clubId: string; licencieId: string; name: string; roles: PublicRoles; playing: PlayerTeams; teams: TeamDto[]; onClose: () => void; onSaved: (changes: PublicRoles & PlayerTeams) => void }) {
  const [initial] = useState(() => rolesOf(roles));
  const [value, setValue] = useState(initial);
  const [startTeams] = useState(() => normalizedTeams(playing.teamId, playing.extraTeamIds));
  const [played, setPlayed] = useState(startTeams);
  const sameTeams = playerTeamIds(played).join() === playerTeamIds(startTeams).join();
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
      await browserApi.licencies.updateProfile(clubId, licencieId, { ...changedFields(initial, value), ...(sameTeams ? {} : played) });
      onSaved({ ...value, ...played });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Modification impossible.");
      setSaving(false);
    }
  }

  async function leave() {
    if (confirming || saving) return;
    if (!sameRoles(value, initial) || !sameTeams) {
      setConfirming(true);
      const ok = await confirm(LEAVE_QUESTION);
      setConfirming(false);
      if (!ok) return;
    }
    onClose();
  }

  return (
    <>
      <Sheet
        open
        // Échap pendant la confirmation ne ferme que la confirmation.
        onClose={() => void leave()}
        title="Équipes et rôles"
        description={name}
        footer={
          <div className="flex flex-col gap-2">
            <Button variant="primary" size="lg" loading={saving} disabled={(sameRoles(value, initial) && sameTeams) || isCoachWithoutTeam(value, teams)} onClick={() => void save()}>
              Enregistrer
            </Button>
            <Button size="lg" onClick={() => void leave()} disabled={saving}>
              Annuler
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-6">
          {error ? (
            <Notice tone="danger" live>
              {error}
            </Notice>
          ) : null}
          <PlayerTeamsField value={played} onChange={setPlayed} teams={teams} />
          <section aria-labelledby="roles" className="flex flex-col gap-1">
            <h3 id="roles" className="text-[15px] font-semibold text-foreground">
              Rôles
            </h3>
            <RolesFields value={value} onChange={setValue} teams={teams} />
          </section>
        </div>
      </Sheet>
      {confirmDialog}
    </>
  );
}
