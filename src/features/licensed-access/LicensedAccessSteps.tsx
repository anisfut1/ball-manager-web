import { Check } from "lucide-react";
import { cn } from "@/components/ui/cn";

const STEPS = ["Retrouve ta fiche avec ton nom", "Crée ton compte ou connecte-toi", "Confirme avec le code reçu"];

/** Le parcours en trois lignes ; dès la deuxième, l'étape en cours est en noir et les précédentes sont cochées. */
export function LicensedAccessSteps({ current, className }: { current: 1 | 2 | 3; className?: string }) {
  return (
    <ol aria-label="Comment ça marche" className={cn("flex flex-col gap-3 text-[15px]", className)}>
      {STEPS.map((label, index) => {
        const step = index + 1;
        const active = step === current && current > 1;
        return (
          <li key={label} aria-current={step === current ? "step" : undefined} className={cn("flex items-center gap-3", active ? "font-semibold text-foreground" : current > 1 ? "text-muted" : "text-foreground")}>
            <span className={cn("type-numeric inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[13px]", active ? "bg-foreground text-white" : "bg-surface-raised text-foreground")}>
              {step < current ? <Check aria-hidden className="size-4" /> : step}
              {step < current ? <span className="sr-only">Fait : </span> : null}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
