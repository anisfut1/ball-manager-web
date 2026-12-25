"use client";

import { useState } from "react";
import { useConfirm } from "@/components/ui/Dialog";
import { ApiError } from "@/lib/api/client";
import type { TableAssignmentRole, TableAssignmentResultDto, TableAssignmentsForMatchDto } from "@/lib/api/tables";
import { TableAssignmentSlot } from "./TableAssignmentSlot";
import { TableSuggestionsSheet } from "./TableSuggestionsSheet";
import { TABLE_ROLES, TABLE_ROLE_LABELS } from "./role-labels";
import { calledOffLabel } from "./table-weeks";
import type { TablesClient } from "./tables-client";

/**
 * Les 4 postes d'un match à domicile, dans sa ligne ouverte (`TablesWeeks`) (§64-§66 de la demande,
 * Arbitre ajouté le 2026-09-28). Le rafraîchissement après
 * affectation/retrait/bascule "pas besoin d'arbitre" passe par `onChanged`
 * (fourni par `TablesBoard`, qui appelle `router.refresh()` + affiche un
 * toast) — jamais de ré-affectation locale silencieuse qui divergerait de
 * l'état réel côté serveur.
 */
export function TableMatchPosts({ client, match, onChanged }: { client: TablesClient; match: TableAssignmentsForMatchDto; onChanged: (message: string) => void }) {
  const [openRole, setOpenRole] = useState<TableAssignmentRole | null>(null);
  const [removingRole, setRemovingRole] = useState<TableAssignmentRole | null>(null);
  const [togglingReferee, setTogglingReferee] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const slotByRole = {
    SCORER: match.assignments.scorer,
    TIMEKEEPER: match.assignments.timekeeper,
    CLUB_DELEGATE: match.assignments.clubDelegate,
    REFEREE: match.assignments.referee,
  } as const;

  async function handleAssigned(role: TableAssignmentRole, result: TableAssignmentResultDto) {
    onChanged(`${result.assignment.licencie.firstName} ${result.assignment.licencie.lastName} affecté·e comme ${TABLE_ROLE_LABELS[role].toLowerCase()}.`);
  }

  async function handleRemove(role: TableAssignmentRole) {
    const slot = slotByRole[role];
    if (!slot) return;
    const ok = await confirm({
      title: "Retirer l'affectation ?",
      description: `Retirer l'affectation de ${slot.licencie.firstName} ${slot.licencie.lastName} ?`,
      confirmLabel: "Retirer",
      destructive: true,
    });
    if (!ok) return;

    setRemovingRole(role);
    try {
      await client.unassign(match.match.id, role);
      onChanged("Affectation retirée, poste remis à « À attribuer ».");
    } catch (error) {
      onChanged(error instanceof ApiError ? error.message : "Retrait impossible.");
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
    try {
      await client.setRefereeStatus(match.match.id, noRefereeNeeded);
      onChanged(noRefereeNeeded ? "Marqué « pas besoin d'arbitre »." : "Un arbitre du club est de nouveau nécessaire.");
    } catch (error) {
      onChanged(error instanceof ApiError ? error.message : "Mise à jour du statut arbitre impossible.");
    } finally {
      setTogglingReferee(false);
    }
  }

  const calledOff = calledOffLabel(match) !== null;
  // Match qui ne se joue pas : seules les personnes prévues restent, à retirer si besoin.
  const roles = calledOff ? TABLE_ROLES.filter((role) => slotByRole[role]) : TABLE_ROLES;

  return (
    <>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {roles.map((role) => (
          <TableAssignmentSlot
            key={role}
            role={role}
            slot={slotByRole[role]}
            onChoose={() => setOpenRole(role)}
            onRemove={() => handleRemove(role)}
            removing={removingRole === role}
            readOnly={calledOff}
            headerExtra={
              role === "REFEREE" && !calledOff ? (
                <label className="flex min-h-8 cursor-pointer items-center gap-1.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--club-accent)]"
                    checked={match.refereeNotNeeded}
                    disabled={togglingReferee}
                    onChange={(e) => handleToggleRefereeNotNeeded(e.target.checked)}
                  />
                  Pas besoin d&apos;arbitre
                </label>
              ) : undefined
            }
            notice={role === "REFEREE" && match.refereeNotNeeded && !calledOff ? "Arbitre officiel FFBB déjà désigné, aucune affectation nécessaire." : undefined}
          />
        ))}
      </div>

      {openRole ? (
        <TableSuggestionsSheet
          client={client}
          matchId={match.match.id}
          role={openRole}
          open={openRole !== null}
          onClose={() => setOpenRole(null)}
          onAssigned={(result) => handleAssigned(openRole, result)}
        />
      ) : null}
      {confirmDialog}
    </>
  );
}
