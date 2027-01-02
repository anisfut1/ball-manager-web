import type { ReactNode } from "react";
import { Check, Plus } from "lucide-react";
import { PhotoWithFallback } from "@/components/ui/PhotoWithFallback";
import { cn } from "@/components/ui/cn";
import type { TableAssignmentRole, TableAssignmentSlotDto } from "@/lib/api/tables";
import { monogram } from "@/lib/ui/accent";
import { TABLE_ROLE_LABELS, TABLE_ROLE_SHORT } from "./role-labels";

const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;

/** Un visage, ou ses initiales. */
function Face({ person, className }: { person: TableAssignmentSlotDto["licencie"]; className: string }) {
  return (
    <PhotoWithFallback
      src={person.photoUrl}
      alt=""
      loading="lazy"
      className={cn("rounded-full object-cover", className)}
      fallback={<span className={cn("inline-flex items-center justify-center rounded-full bg-surface-muted font-semibold text-muted", className)}>{monogram(fullName(person))}</span>}
    />
  );
}

/** Les visages d'un match complet, l'un sur l'autre, au bout de sa ligne. */
export function FaceStack({ people }: { people: readonly TableAssignmentSlotDto["licencie"][] }) {
  return (
    <span aria-hidden className="flex ml-auto shrink-0 pl-1">
      {people.map((person, i) => (
        <Face key={`${person.id}-${i}`} person={person} className="-ml-1 size-7 text-[10px] ring-2 ring-surface-raised" />
      ))}
    </span>
  );
}

/**
 * Un poste : un visage et un prénom, ou un rond en pointillé « + ». Quatre de front (plan 42). Avec `onPress`, toute la
 * case se touche ; `action` dit ce qui se passe. Sans : on lit seulement.
 */
export function PostTile({ role, slot, mine = false, teams, skipped = false, busy = false, action, onPress }: { role: TableAssignmentRole; slot: TableAssignmentSlotDto | null; /** La personne affichée tient ce poste : en noir, « Toi ». */ mine?: boolean; /** Gestion : l'équipe de la personne, sous son poste. */ teams?: string; /** Arbitre désigné par la FFBB : personne à chercher. */ skipped?: boolean; busy?: boolean; /** « Choisir un arbitre » : le nom du bouton pour les lecteurs d'écran. */ action?: string; onPress?: () => void }) {
  const person = slot?.licencie ?? null;
  const face = "size-[50px] text-[15px]";
  const who = skipped ? "FFBB" : person ? (mine ? "Toi" : person.firstName) : "Libre";
  const spoken = skipped ? "arbitre officiel FFBB déjà désigné" : person ? [fullName(person), teams, mine ? "toi" : null, slot?.hasConflict ? "conflit" : null].filter(Boolean).join(", ") : "poste libre";
  const content: ReactNode = (
    <>
      <span aria-hidden className={cn("mb-1.5 inline-flex rounded-full", slot?.hasConflict && !skipped && "ring-2 ring-danger ring-offset-2")}>
        {skipped ? (
          <span className={cn("inline-flex items-center justify-center rounded-full bg-success-soft text-success", face)}>
            <Check className="size-5" />
          </span>
        ) : person && mine ? (
          <span className={cn("inline-flex items-center justify-center rounded-full bg-foreground font-semibold text-surface-raised", face)}>{monogram(fullName(person))}</span>
        ) : person ? (
          <Face person={person} className={face} />
        ) : (
          <span className={cn("inline-flex items-center justify-center rounded-full border-[1.5px] border-dashed border-subtle", face, onPress ? "text-foreground" : "text-subtle")}>{onPress ? <Plus strokeWidth={1.6} className="size-5" /> : null}</span>
        )}
      </span>
      <span aria-hidden className={cn("text-reflow block max-w-full text-[13px] font-semibold leading-tight", person || skipped || onPress ? "text-foreground" : "text-muted")}>
        {who}
      </span>
      <span aria-hidden className="block max-w-full text-[13px] leading-snug text-muted">
        {TABLE_ROLE_SHORT[role]}
      </span>
      {teams && person && !skipped ? (
        <span aria-hidden className="text-reflow block max-w-full text-[13px] leading-snug text-muted">
          {teams}
        </span>
      ) : null}
    </>
  );
  const shape = "flex w-full min-w-0 flex-col items-center rounded-[var(--radius-sm)] py-1 text-center";
  const label = `${TABLE_ROLE_LABELS[role]} : ${spoken}`;
  return (
    <li className="min-w-0" title={person && !skipped ? fullName(person) : undefined}>
      {onPress ? (
        <button type="button" disabled={busy} aria-busy={busy || undefined} aria-label={`${action}. ${label}`} onClick={onPress} className={cn(shape, "transition-colors hover:bg-surface-hover active:scale-[0.97] disabled:opacity-60")}>
          {content}
        </button>
      ) : (
        <div className={shape}>
          <span className="sr-only">{label}</span>
          {content}
        </div>
      )}
    </li>
  );
}

/** Les quatre postes d'un match, et ce qui ne va pas dessous. */
export function PostGrid({ children, conflicts, error }: { children: ReactNode; conflicts: readonly TableAssignmentSlotDto[]; error?: ReactNode }) {
  return (
    <>
      <ul className="grid grid-cols-4 gap-1.5">{children}</ul>
      {conflicts.map((slot) => (
        <p key={slot.id} className="text-reflow text-sm font-medium text-danger">
          Conflit, {slot.licencie.firstName} : {slot.conflictReason ?? "à vérifier"}
        </p>
      ))}
      {error}
    </>
  );
}
