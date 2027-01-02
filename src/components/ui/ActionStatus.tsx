import { CheckCircle2, Info, OctagonAlert } from "lucide-react";
import { cn } from "./cn";
import { Ring } from "./Ring";

export type ActionStatusValue = { kind: "pending" | "success" | "info" | "error"; text: string };

/**
 * Retour d'une action admin (en cours / réussie / mise en attente / en échec) : icône + texte,
 * annoncé aux lecteurs d'écran (`role=status`, ou `alert` en échec).
 */
export function ActionStatus({ status, className }: { status: ActionStatusValue | null; className?: string }) {
  if (!status) return null;
  const icon =
    status.kind === "pending" ? <Ring className="mt-px size-4 text-muted" /> : status.kind === "success" ? <CheckCircle2 className="text-success" /> : status.kind === "info" ? <Info className="text-info" /> : <OctagonAlert className="text-danger" />;
  return (
    <p
      role={status.kind === "error" ? "alert" : "status"}
      aria-live="polite"
      className={cn(
        "flex items-start gap-2 text-[13px] leading-snug [&_svg]:mt-px [&_svg]:size-4 [&_svg]:shrink-0",
        status.kind === "success" ? "text-success" : status.kind === "error" ? "text-danger" : status.kind === "info" ? "text-foreground" : "text-muted",
        className,
      )}
    >
      <span aria-hidden className="inline-flex">
        {icon}
      </span>
      <span className="text-reflow">{status.text}</span>
    </p>
  );
}
