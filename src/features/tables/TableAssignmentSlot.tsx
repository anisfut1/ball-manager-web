"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/Field";
import { PersonAvatar } from "@/components/ui/Avatar";
import { cn } from "@/components/ui/cn";
import type { TableAssignmentRole, TableAssignmentSlotDto } from "@/lib/api/tables";
import { TABLE_ROLE_LABELS } from "./role-labels";

/**
 * Un des postes d'un match (§65/§66 de la demande) : affecté (un conflit est dit, jamais corrigé automatiquement, §45/§79)
 * ou « À attribuer ». Un seul bouton noir par match : le premier poste vide (`first`). « Modifier » ouvre le panneau, où
 * l'on remplace ou retire la personne.
 */
export function TableAssignmentSlot({
  role,
  slot,
  first,
  onChoose,
  onRemove,
  removing,
  extra,
  notice,
  readOnly = false,
  error = null,
}: {
  role: TableAssignmentRole;
  slot: TableAssignmentSlotDto | null;
  first: boolean;
  onChoose: () => void;
  onRemove: () => void;
  removing: boolean;
  /** Arbitre : l'interrupteur « Pas besoin d'arbitre ». */
  extra?: ReactNode;
  /** Remplace la personne : arbitre officiel déjà désigné. */
  notice?: ReactNode;
  /** Match qui ne se joue pas : on retire encore quelqu'un, on ne désigne plus. */
  readOnly?: boolean;
  /** Changement refusé, dit ici même. */
  error?: string | null;
}) {
  const label = TABLE_ROLE_LABELS[role].toLowerCase();
  return (
    <PostTile
      role={role}
      person={slot?.licencie ?? null}
      name={notice || !slot ? null : `${slot.licencie.firstName} ${slot.licencie.lastName}`}
      skipped={Boolean(notice)}
      detail={notice ?? (slot?.hasConflict ? slot.conflictReason : slot?.teams.map((t) => t.name).join(", ")) ?? null}
      conflict={Boolean(slot?.hasConflict) && !notice}
      extra={extra}
      actions={
        notice ? null : slot && readOnly ? (
          <Button onClick={onRemove} loading={removing} aria-label={`Retirer le ${label}`}>
            Retirer
          </Button>
        ) : (
          <Button variant={first ? "primary" : "secondary"} onClick={onChoose} loading={removing} aria-label={slot ? `${slot.hasConflict ? "Remplacer" : "Modifier"} le ${label}` : `Choisir un ${label}`}>
            {slot ? (slot.hasConflict ? "Remplacer" : "Modifier") : "Choisir"}
          </Button>
        )
      }
    >
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
    </PostTile>
  );
}

/** La ligne d'un poste, la même pour les deux espaces : la personne à gauche, ce qu'on peut faire à droite. */
export function PostTile({ role, person, name, detail, conflict = false, skipped = false, extra, actions, children }: { role: TableAssignmentRole; person: { photoUrl?: string | null } | null; name: ReactNode; detail?: ReactNode; conflict?: boolean; /** Personne à chercher : arbitre déjà désigné par la FFBB. */ skipped?: boolean; extra?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-2 border-t border-border py-3">
      <div className="flex items-center gap-3">
        {skipped ? (
          <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center text-success [&_svg]:size-5">
            <Check />
          </span>
        ) : person && typeof name === "string" ? (
          <PersonAvatar name={name} src={person.photoUrl} size="md" />
        ) : (
          <span aria-hidden className="size-9 shrink-0 rounded-full border-[1.5px] border-dashed border-border-strong" />
        )}
        <div className="text-reflow min-w-0 flex-1 leading-tight">
          <p className="text-sm text-muted">{TABLE_ROLE_LABELS[role]}</p>
          {skipped ? null : <p className={cn("text-base font-semibold tracking-[-0.02em]", name ? "text-foreground" : "text-muted")}>{name ?? "À attribuer"}</p>}
          {detail ? <p className={cn("text-sm", conflict ? "font-medium text-danger" : "text-muted")}>{conflict ? <>Conflit : {detail}</> : detail}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 gap-1.5">{actions}</div> : null}
      </div>
      {extra}
      {children}
    </div>
  );
}
