"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/Field";
import { useConfirm } from "@/components/ui/Dialog";
import { calledOffLabel, missingRoles } from "@/features/tables/table-weeks";
import { PostTile } from "@/features/tables/TableAssignmentSlot";
import { deletePublicTableAssignment, putPublicTableAssignment, type PublicTableAssignmentsForMatchDto, type TableAssignmentRole } from "@/lib/api/publicTables";
import { ApiError } from "@/lib/api/client";
import { TABLE_ROLES, TABLE_ROLE_LABELS } from "@/features/tables/role-labels";

/**
 * Postes d'un match, vus par un joueur ou un parent (retour du club, 2026-09-29) : pas de panneau de
 * suggestions (le flux public n'est QUE de l'auto-affectation, jamais une
 * suggestion pour quelqu'un d'autre) — un poste vide se prend directement
 * ("Se positionner"), le sien se libère directement ("Se retirer"), et
 * celui de quelqu'un d'autre n'a AUCUNE action (ni "Modifier" ni
 * "Retirer") : c'est tout le sens de la demande.
 */
export function PublicMatchPosts({
  clubSlug,
  token,
  meId,
  match,
  onChanged,
}: {
  clubSlug: string;
  token: string;
  meId: string;
  match: PublicTableAssignmentsForMatchDto;
  onChanged: (message: string) => void;
}) {
  const [pendingRole, setPendingRole] = useState<TableAssignmentRole | null>(null);
  const [roleError, setRoleError] = useState<{ role: TableAssignmentRole; message: string; canForce?: boolean } | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const slotByRole = {
    SCORER: match.assignments.scorer,
    TIMEKEEPER: match.assignments.timekeeper,
    CLUB_DELEGATE: match.assignments.clubDelegate,
    REFEREE: match.assignments.referee,
  } as const;

  async function choose(role: TableAssignmentRole, ignoreMatchConflict = false) {
    setPendingRole(role);
    setRoleError(null);
    try {
      await putPublicTableAssignment(clubSlug, token, match.match.id, role, undefined, ignoreMatchConflict);
      onChanged(`C'est noté : ${TABLE_ROLE_LABELS[role].toLowerCase()}`);
    } catch (err) {
      // Son équipe joue sur ce créneau (retour du club, 2026-10-08) : avertissement, mais il peut ne pas jouer et faire la table.
      const canForce = err instanceof ApiError && err.code === "MATCH_CONFLICT";
      setRoleError({ role, message: err instanceof ApiError ? err.message : "Tu n'as pas pu être positionné·e. Réessaie.", canForce });
    } finally {
      setPendingRole(null);
    }
  }

  async function remove(role: TableAssignmentRole) {
    const ok = await confirm({ title: "Te retirer de cette table ?", description: `Le poste de ${TABLE_ROLE_LABELS[role].toLowerCase()} redevient libre, quelqu'un d'autre pourra le prendre.`, confirmLabel: "Me retirer" });
    if (!ok) return;
    setPendingRole(role);
    setRoleError(null);
    try {
      await deletePublicTableAssignment(clubSlug, token, match.match.id, role);
      onChanged("Poste libéré");
    } catch (err) {
      setRoleError({ role, message: err instanceof ApiError ? err.message : "Retrait impossible." });
    } finally {
      setPendingRole(null);
    }
  }

  const firstFree = missingRoles(match)[0];
  /** Un seul poste par personne et par match : l'API refuse le second. */
  const mine = TABLE_ROLES.some((role) => slotByRole[role]?.licencie.id === meId);
  const roles = calledOffLabel(match) ? TABLE_ROLES.filter((role) => slotByRole[role]) : TABLE_ROLES;

  return (
    <>
      <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
        {roles.map((role) => {
          const slot = slotByRole[role];
          const isMe = slot?.licencie.id === meId;
          const refereeSkipped = role === "REFEREE" && match.refereeNotNeeded;
          const busy = pendingRole === role;

          return (
            <PostTile
              key={role}
              role={role}
              person={slot?.licencie ?? null}
              name={slot ? `${slot.licencie.firstName} ${slot.licencie.lastName}${isMe ? " (toi)" : ""}` : null}
              skipped={refereeSkipped && !slot}
              conflict={Boolean(slot?.hasConflict)}
              detail={refereeSkipped && !slot ? "Arbitre officiel FFBB déjà désigné" : slot?.hasConflict ? slot.conflictReason : null}
              actions={
                isMe ? (
                  <Button loading={busy} onClick={() => remove(role)}>
                    Se retirer
                  </Button>
                ) : slot || refereeSkipped || mine ? null : (
                  <Button variant={role === firstFree ? "primary" : "secondary"} loading={busy} onClick={() => choose(role)}>
                    Se positionner
                  </Button>
                )
              }
            >
              {roleError?.role === role ? (
                roleError.canForce ? (
                  <div className="flex flex-col gap-2 rounded-[var(--radius-sm)] bg-warning-soft p-3">
                    <p className="flex items-start gap-1.5 text-[13px] text-warning">
                      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      <span>
                        {roleError.message}, ton équipe joue sur ce créneau. Si tu ne joues pas ce match, tu peux quand même faire la table.
                      </span>
                    </p>
                    <Button loading={busy} onClick={() => choose(role, true)}>
                      Me positionner quand même
                    </Button>
                  </div>
                ) : (
                  <FormMessage tone="danger">{roleError.message}</FormMessage>
                )
              ) : null}
            </PostTile>
          );
        })}
      </div>
      {confirmDialog}
    </>
  );
}
