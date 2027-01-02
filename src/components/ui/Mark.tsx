import { Check } from "lucide-react";
import { cn } from "./cn";

/** Rond de choix : noir et coché, ou en creux. Suit un champ `peer` caché, qui garde le clavier et les lecteurs d'écran. */
export function Mark({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden className={cn("inline-flex size-[26px] shrink-0 items-center justify-center rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foreground", checked ? "bg-foreground text-surface-raised" : "shadow-[inset_0_0_0_1.5px_rgb(0_0_0/0.45)]")}>
      {checked ? <Check className="size-4" /> : null}
    </span>
  );
}
