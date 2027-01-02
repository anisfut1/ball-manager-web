import { cn } from "./cn";

/** Attente courte (plan 41) : un anneau fin dont la queue s'estompe, de la couleur du texte. Le libellé à côté dit ce qui se fait. */
export function Ring({ className }: { className?: string }) {
  return <span aria-hidden data-ring className={cn("ring-wait", className)} />;
}
