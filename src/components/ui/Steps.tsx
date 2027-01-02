import type { ReactNode } from "react";
import { cn } from "./cn";

/** Où on en est dans un parcours : un trait par étape, noir jusqu'à celle qui est ouverte. */
export function StepBars({ step, count = 3, className }: { step: number; count?: number; className?: string }) {
  return (
    <div role="img" aria-label={`Étape ${step} sur ${count}`} className={cn("flex gap-1.5", className)}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={cn("h-1 flex-1 rounded-full", i < step ? "bg-foreground" : "bg-border-strong")} />
      ))}
    </div>
  );
}

/** Téléphone : le bouton de l'étape flotte au-dessus de la barre du bas. Ordinateur : à sa place, seulement avec `always`. */
export function StepFoot({ note, always, children }: { note?: ReactNode; /** Aussi sur ordinateur (dernière étape). */ always?: boolean; children: ReactNode }) {
  return (
    <div className={cn("sticky bottom-[calc(env(safe-area-inset-bottom)+92px)] z-30 flex flex-col gap-2.5 max-lg:surface-glass max-lg:surface-floating rounded-[var(--radius-xl)] max-lg:p-3 lg:static", !always && "lg:hidden")}>
      {note ? <p className="text-center text-sm text-muted">{note}</p> : null}
      {children}
    </div>
  );
}
