import { cn } from "@/components/ui/cn";

const STEPS = ["Retrouve ta fiche avec ton nom", "Crée ton compte avec ton email", "Confirme avec le code reçu"];

/** Le parcours en trois lignes de texte, sans décor. */
export function LicensedAccessSteps({ className }: { className?: string }) {
  return (
    <ol aria-label="Comment ça marche" className={cn("flex flex-col gap-2 text-sm text-muted", className)}>
      {STEPS.map((label, index) => (
        <li key={label} className="flex items-baseline gap-3">
          <span className="type-numeric w-3 text-foreground">{index + 1}</span>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}
