"use client";

import type { ReactNode } from "react";
import { Check, HelpCircle, X } from "lucide-react";
import { cn } from "@/components/ui/cn";
import type { MatchAvailabilityValue, TrainingResponseValue } from "@/lib/api/teamLife";
import { RESPONSE_ORDER, responseLabel } from "./labels";

type Tone = "success" | "danger" | "warning";

const ACTIVE: Record<Tone, string> = {
  success: "bg-success text-white",
  danger: "bg-danger text-white",
  warning: "bg-warning text-white",
};

export interface Choice<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  tone: Tone;
  /** L'action attendue : noire tant que rien n'est répondu (une seule par bloc). */
  primary?: boolean;
}

/**
 * Réponse en un geste (cible ≥ 44 px, mobile d'abord). La réponse choisie
 * reste visible et peut être changée. `aria-pressed` annonce l'état.
 */
export function ChoiceButtons<T extends string>({ choices, value, onChange, disabled, label }: { choices: Choice<T>[]; value: T | null; onChange: (value: T) => void; disabled?: boolean; label: string }) {
  return (
    <div role="group" aria-label={label} className={cn("grid gap-2", choices.length === 2 ? "grid-cols-2" : "grid-cols-[repeat(auto-fit,minmax(5rem,1fr))]")}>
      {choices.map((choice) => {
        const selected = value === choice.value;
        return (
          <button
            key={choice.value}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onChange(choice.value)}
            className={cn(
              "inline-flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold tracking-[-0.01em] transition-[background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0",
              // 3 choix : sans icône, texte un peu plus petit (« Indisponible » entier), sur deux rangs si le texte est agrandi ;
              // 2 choix : le libellé peut passer sur deux lignes.
              choices.length === 3 ? "px-0.5 text-xs min-[360px]:text-[13px]" : "h-auto min-h-11 px-3 py-2 leading-tight",
              selected ? ACTIVE[choice.tone] : choice.primary && value === null ? "bg-foreground text-white hover:bg-foreground/85" : "bg-surface-muted text-foreground hover:bg-surface-sunken active:bg-surface-sunken",
            )}
          >
            {choice.icon && choices.length !== 3 ? (
              <span aria-hidden className="inline-flex">
                {choice.icon}
              </span>
            ) : null}
            <span className="text-center">{choice.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const TRAINING_CHOICES: Choice<TrainingResponseValue>[] = RESPONSE_ORDER.map((v) => ({
  value: v,
  label: responseLabel(v),
  icon: v === "PRESENT" ? <Check /> : v === "ABSENT" ? <X /> : <HelpCircle />,
  tone: v === "PRESENT" ? "success" : v === "ABSENT" ? "danger" : "warning",
}));

/** Entraînement : Présent·e / Absent·e / Incertain·e. */
export function ResponseButtons({ value, onChange, disabled, label }: { value: TrainingResponseValue | null; onChange: (value: TrainingResponseValue) => void; disabled?: boolean; label: string }) {
  return <ChoiceButtons choices={TRAINING_CHOICES} value={value} onChange={onChange} disabled={disabled} label={label} />;
}

const AVAILABILITY_CHOICES: Choice<MatchAvailabilityValue>[] = [
  { value: "AVAILABLE", label: "Disponible", icon: <Check />, tone: "success" },
  { value: "UNAVAILABLE", label: "Indisponible", icon: <X />, tone: "danger" },
  { value: "UNCERTAIN", label: "Incertain·e", icon: <HelpCircle />, tone: "warning" },
];

/** Match : Disponible / Indisponible / Incertain·e (≠ convocation). */
export function AvailabilityButtons({ value, onChange, disabled, label }: { value: MatchAvailabilityValue | null; onChange: (value: MatchAvailabilityValue) => void; disabled?: boolean; label: string }) {
  return <ChoiceButtons choices={AVAILABILITY_CHOICES} value={value} onChange={onChange} disabled={disabled} label={label} />;
}
