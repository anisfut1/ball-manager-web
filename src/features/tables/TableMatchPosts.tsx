"use client";

import { useState } from "react";
import { useConfirm } from "@/components/ui/Dialog";
import { Switch } from "@/components/ui/Switch";
import { ApiError } from "@/lib/api/client";
import type { TableAssignmentRole, TableAssignmentResultDto, TableAssignmentsForMatchDto } from "@/lib/api/tables";
import { TableAssignmentSlot } from "./TableAssignmentSlot";
import { TableSuggestionsSheet } from "./TableSuggestionsSheet";
import { TABLE_ROLES, TABLE_ROLE_LABELS } from "./role-labels";
import { calledOffLabel, missingRoles } from "./table-weeks";
import type { TablesClient } from "./tables-client";

/**
 * Les 4 postes d'un match à domicile, dans sa ligne ouverte (`TablesWeeks`) (§64-§66 de la demande,
 * Arbitre ajouté le 2026-09-28). Le rafraîchissement après
 * affectation/retrait/bascule "pas besoin d'arbitre" passe par `onChanged`
 * (fourni par `TablesBoard`, qui appelle `router.refresh()` + affiche un
 * toast) — jamais de ré-affectation locale silencieuse qui divergerait de
 * l'état réel côté serveur.
 */
export function TableMatchPosts({ client, match, onChanged, onStale }: { client: TablesClient; match: TableAssignmentsForMatchDto; onChanged: (message: string) => void; /** Relire sans rien annoncer. */ onStale: () => void }) {
  const [openRole, setOpenRole] = useState<TableAssignmentRole | null>(null);
  const [removingRole, setRemovingRole] = useState<TableAssignmentRole | null>(null);
  const [togglingReferee, setTogglingReferee] = useState(false);
  /** Dit dans la tuile du poste concerné, jusqu'au prochain essai. */
  const [error, setError] = useState<{ role: TableAssignmentRole; message: string } | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const slotByRole = {
    SCORER: match.assignments.scorer,
    TIMEKEEPER: match.assignments.timekeeper,
    CLUB_DELEGATE: match.assignments.clubDelegate,
    REFEREE: match.assignments.referee,
  } as const;

  async function handleAssigned(role: TableAssignmentRole, result: TableAssignmentResultDto) {
    onChanged(`${result.assignment.licencie.firstName} ${result.assignment.licencie.lastName} affecté·e comme ${TABLE_ROLE_LABELS[role].toLowerCase()}`);
  }

  async function handleRemove(role: TableAssignmentRole) {
    const slot = slotByRole[role];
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
      setError({ role, message: error instanceof ApiError ? error.message : "Retrait impossible pour l'instant." });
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
      setError({ role: "REFEREE", message: error instanceof ApiError ? error.message : "Changement impossible pour l'instant." });
    } finally {
      setTogglingReferee(false);
    }
  }

  const calledOff = calledOffLabel(match) !== null;
  // Match qui ne se joue pas : seules les personnes prévues restent, à retirer si besoin.
  const firstEmpty = calledOff ? undefined : missingRoles(match)[0];
  const roles = calledOff ? TABLE_ROLES.filter((role) => slotByRole[role]) : TABLE_ROLES;

  return (
    <>
      <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
        {roles.map((role) => (
          <TableAssignmentSlot
            key={role}
            role={role}
            slot={slotByRole[role]}
            first={role === firstEmpty}
            onChoose={() => setOpenRole(role)}
            onRemove={() => handleRemove(role)}
            removing={removingRole === role}
            readOnly={calledOff}
            extra={
              role === "REFEREE" && !calledOff ? (
                <Switch label="Pas besoin d'arbitre" checked={match.refereeNotNeeded} disabled={togglingReferee} onChange={(next) => void handleToggleRefereeNotNeeded(next)} />
              ) : undefined
            }
            notice={role === "REFEREE" && match.refereeNotNeeded && !calledOff ? "Arbitre officiel FFBB déjà désigné" : undefined}
            error={error?.role === role ? error.message : null}
          />
        ))}
      </div>

      {openRole ? (
        <TableSuggestionsSheet
          client={client}
          match={match.match}
          role={openRole}
          holder={slotByRole[openRole]?.licencie ?? null}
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
