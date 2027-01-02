"use client";

import { useState } from "react";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { ApiError } from "@/lib/api/client";
import type { TableAssignmentRole, TableAssignmentResultDto, TableAssignmentsForMatchDto } from "@/lib/api/tables";
import { PostGrid, PostTile } from "./PostTiles";
import { TableSuggestionsSheet } from "./TableSuggestionsSheet";
import { TABLE_ROLES, TABLE_ROLE_LABELS, TABLE_ROLE_QUESTIONS } from "./role-labels";
import { calledOffLabel, conflictSlots, slotOf } from "./table-weeks";
import type { TablesClient } from "./tables-client";

/**
 * Les 4 postes d'un match à domicile pour qui désigne (§64-§66 de la demande, plan 42) : toucher une case ouvre le panneau
 * « Qui chronomètre ? », où l'on choisit, remplace ou retire ; celui de l'arbitre porte aussi « Pas besoin d'arbitre ».
 * Le rafraîchissement passe par `onChanged` (`router.refresh()` + message) : jamais de ré-affectation locale silencieuse
 * qui divergerait de l'état réel côté serveur.
 */
export function TableMatchPosts({ client, match, meId = null, onChanged, onStale }: { client: TablesClient; match: TableAssignmentsForMatchDto; /** Personne affichée, dans l'espace licencié : son poste est en noir. */ meId?: string | null; onChanged: (message: string) => void; /** Relire sans rien annoncer. */ onStale: () => void }) {
  const [openRole, setOpenRole] = useState<TableAssignmentRole | null>(null);
  const [removingRole, setRemovingRole] = useState<TableAssignmentRole | null>(null);
  const [togglingReferee, setTogglingReferee] = useState(false);
  /** Dit sous les postes, jusqu'au prochain essai. */
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  function handleAssigned(role: TableAssignmentRole, result: TableAssignmentResultDto) {
    onChanged(`${result.assignment.licencie.firstName} ${result.assignment.licencie.lastName} affecté·e comme ${TABLE_ROLE_LABELS[role].toLowerCase()}`);
  }

  async function handleRemove(role: TableAssignmentRole) {
    const slot = slotOf(match, role);
    if (!slot) return;
    const ok = await confirm({
      title: `Retirer ${slot.licencie.firstName} ${slot.licencie.lastName} ?`,
      description: `Le poste de ${TABLE_ROLE_LABELS[role].toLowerCase()} redevient à pourvoir. Ses autres tables ne changent pas.`,
      confirmLabel: `Retirer ${slot.licencie.firstName}`,
    });
    if (!ok) return;

    setRemovingRole(role);
    setError(null);
    try {
      await client.unassign(match.match.id, role);
      onChanged("Poste libéré");
    } catch (error) {
      setError(error instanceof ApiError ? error.message : "Retrait impossible pour l'instant.");
    } finally {
      setRemovingRole(null);
    }
  }

  /**
   * Retour du club, 2026-09-28 : "il est possible qu'un arbitre officiel
   * soit désigné, donc avoir la possibilité de cocher un truc style pas
   * besoin d'arbitre". N'affecte jamais aucun licencié — voir
   * ball-manager-back/docs/TABLE_ASSIGNMENTS.md, match_referee_overrides.
   */
  async function handleToggleRefereeNotNeeded(noRefereeNeeded: boolean) {
    setTogglingReferee(true);
    setError(null);
    try {
      await client.setRefereeStatus(match.match.id, noRefereeNeeded);
      onChanged(noRefereeNeeded ? "Pas besoin d'arbitre pour ce match" : "Un arbitre du club est de nouveau nécessaire");
    } catch (error) {
      setError(error instanceof ApiError ? error.message : "Changement impossible pour l'instant.");
    } finally {
      setTogglingReferee(false);
      setOpenRole(null);
    }
  }

  const calledOff = calledOffLabel(match) !== null;
  // Match qui ne se joue pas : seules les personnes prévues restent, à retirer si besoin.
  const roles = calledOff ? TABLE_ROLES.filter((role) => slotOf(match, role)) : TABLE_ROLES;
  if (roles.length === 0) return null;
  const refereeSwitch = <Switch label="Pas besoin d'arbitre" description="Un arbitre officiel FFBB est déjà désigné" checked={match.refereeNotNeeded} disabled={togglingReferee} onChange={(next) => void handleToggleRefereeNotNeeded(next)} />;

  return (
    <>
      <PostGrid conflicts={calledOff ? [] : conflictSlots(match)} error={error ? <FormMessage tone="danger">{error}</FormMessage> : null}>
        {roles.map((role) => {
          const slot = slotOf(match, role);
          const post = TABLE_ROLE_LABELS[role].toLowerCase();
          return (
            <PostTile
              key={role}
              role={role}
              slot={slot}
              teams={slot?.teams.map((t) => t.name).join(", ")}
              mine={slot !== null && slot.licencie.id === meId}
              skipped={role === "REFEREE" && match.refereeNotNeeded && !calledOff}
              busy={removingRole === role}
              action={calledOff ? `Retirer le ${post}` : slot ? `${slot.hasConflict ? "Remplacer" : "Modifier"} le ${post}` : `Choisir un ${post}`}
              onPress={() => (calledOff ? void handleRemove(role) : setOpenRole(role))}
            />
          );
        })}
      </PostGrid>

      {openRole === "REFEREE" && match.refereeNotNeeded ? (
        <Sheet open onClose={() => setOpenRole(null)} title={TABLE_ROLE_QUESTIONS.REFEREE} side="bottom">
          {refereeSwitch}
        </Sheet>
      ) : openRole ? (
        <TableSuggestionsSheet
          client={client}
          match={match.match}
          role={openRole}
          holder={slotOf(match, openRole)}
          before={openRole === "REFEREE" ? refereeSwitch : undefined}
          onStale={onStale}
          onRemove={() => {
            setOpenRole(null);
            void handleRemove(openRole);
          }}
          onClose={() => setOpenRole(null)}
          onAssigned={(result) => handleAssigned(openRole, result)}
        />
      ) : null}
      {confirmDialog}
    </>
  );
}
