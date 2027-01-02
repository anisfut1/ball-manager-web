import type { ReactNode } from "react";
import { cn } from "./cn";

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral" | "accent";

/** Une couleur, un sens, partout (REGLES_UI.md §9). `accent` : on attend la réponse de cette personne. */
const tones: Record<BadgeTone, string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
  neutral: "text-muted",
  accent: "text-accent-text",
};

/** État : un point (ou une icône) et un mot, sans étiquette. La couleur n'est jamais seule à porter le sens. */
export function StatusBadge({
  tone = "neutral",
  icon,
  dot = !icon,
  children,
  size = "md",
  className,
}: {
  tone?: BadgeTone;
  icon?: ReactNode;
  dot?: boolean;
  children: ReactNode;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span className={cn("inline-flex min-h-6 max-w-full shrink-0 items-center gap-1.5 font-medium leading-none [&_svg]:size-3.5 [&_svg]:shrink-0", size === "sm" ? "text-[13px]" : "text-sm", tones[tone], className)}>
      {icon ? <span aria-hidden className="inline-flex">{icon}</span> : dot ? <span aria-hidden className="size-[7px] shrink-0 rounded-full bg-current" /> : null}
      <span className="truncate leading-tight">{children}</span>
    </span>
  );
}
