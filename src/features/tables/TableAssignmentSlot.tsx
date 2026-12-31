"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/Field";
import { PersonAvatar } from "@/components/ui/Avatar";
import { cn } from "@/components/ui/cn";
import type { TableAssignmentRole, TableAssignmentSlotDto } from "@/lib/api/tables";
import { TABLE_ROLE_LABELS } from "./role-labels";

/**
 * Un des postes d'un match (§65/§66 de la demande) : affecté (avec
 * éventuel conflit détecté, jamais corrigé automatiquement — §45/§79) ou
 * "À attribuer". Purement présentationnel ; l'ouverture du panneau de
 * suggestions et le retrait sont pilotés par `TableMatchCard`.
 *
 * `headerExtra`/`notice` : réservés au poste Arbitre (§ retour du club,
 * 2026-09-28 : "possibilité de cocher pas besoin d'arbitre") — `headerExtra`
 * porte l'interrupteur, `notice` remplace le contenu habituel (affecté/à
 * attribuer) quand il est allumé. `undefined` pour les 3 autres rôles :
 * ce composant reste sinon identique à avant leur ajout.
 */
export function TableAssignmentSlot({
  role,
  slot,
  onChoose,
  onRemove,
  removing,
  headerExtra,
  notice,
  readOnly = false,
  error = null,
}: {
  role: TableAssignmentRole;
  slot: TableAssignmentSlotDto | null;
  onChoose: () => void;
  onRemove: () => void;
  removing: boolean;
  headerExtra?: ReactNode;
  notice?: ReactNode;
  /** Match qui ne se joue pas : on retire encore quelqu'un, on ne désigne plus. */
  readOnly?: boolean;
  /** Changement refusé, dit ici même. */
  error?: string | null;
}) {
  const name = slot ? `${slot.licencie.firstName} ${slot.licencie.lastName}` : null;
  return (
    <PostTile
      role={role}
      person={slot?.licencie ?? null}
      name={notice ? null : name}
      skipped={Boolean(notice)}
      detail={notice ?? (slot?.hasConflict ? slot.conflictReason : slot?.teams.map((t) => t.name).join(", ")) ?? null}
      conflict={Boolean(slot?.hasConflict) && !notice}
      extra={headerExtra}
      actions={
        notice ? null : slot ? (
          <>
            {readOnly ? null : (
              <Button variant="secondary" size="sm" className="bg-surface-raised" onClick={onChoose}>
                {slot.hasConflict ? "Choisir un remplaçant" : "Modifier"}
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onRemove} loading={removing}>
              Retirer
            </Button>
          </>
        ) : (
          <Button variant="primary" size="sm" onClick={onChoose}>
            Choisir
          </Button>
        )
      }
    >
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
    </PostTile>
  );
}

/** La tuile d'un poste, la même pour les deux espaces : la personne à gauche, ce qu'on peut faire à droite. */
export function PostTile({ role, person, name, detail, conflict = false, skipped = false, extra, actions, children }: { role: TableAssignmentRole; person: { photoUrl?: string | null } | null; name: ReactNode; detail?: ReactNode; conflict?: boolean; /** Personne à chercher : arbitre déjà désigné par la FFBB. */ skipped?: boolean; extra?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col justify-center gap-2.5 rounded-[var(--radius-md)] p-3", conflict ? "bg-danger-soft" : "bg-surface-muted")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        {skipped ? (
          <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center text-success [&_svg]:size-5">
            <Check />
          </span>
        ) : person && typeof name === "string" ? (
          <PersonAvatar name={name} src={person.photoUrl} size="md" />
        ) : (
          <span aria-hidden className="size-9 shrink-0 rounded-full border-[1.5px] border-dashed border-border-strong" />
        )}
        <div className="min-w-[6.5rem] flex-1 leading-tight">
          <p className="text-[13px] text-muted">{TABLE_ROLE_LABELS[role]}</p>
          {skipped ? null : <p className={cn("text-reflow text-[15px] font-semibold", name ? "text-foreground" : "text-muted")}>{name ?? "À attribuer"}</p>}
          {conflict ? (
            <StatusBadge size="sm" tone="danger">
              Conflit
            </StatusBadge>
          ) : null}
          {detail ? <p className={cn("text-reflow text-[13px]", conflict ? "text-danger" : "text-muted")}>{detail}</p> : null}
        </div>
        {actions ? <div className="ml-auto flex shrink-0 gap-1.5">{actions}</div> : null}
      </div>
      {extra}
      {children}
    </div>
  );
}
