import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

type CardVariant = "default" | "interactive" | "glow" | "muted";

/**
 * Carte : papier blanc, filet, ombre d'un pixel (design-system/scsb/MASTER.md).
 * `interactive` = fond qui s'éclaircit au survol ; `glow` = mise en avant par un filet net.
 */
export function Card({ variant = "default", padded = true, className, children, ...props }: { variant?: CardVariant; padded?: boolean } & ComponentProps<"div">) {
  if (variant === "muted") {
    return (
      <div className={cn("surface-panel", padded && "p-4 sm:p-5", className)} {...props}>
        {children}
      </div>
    );
  }
  return (
    <div
      data-interactive={variant === "interactive" || undefined}
      data-glow={variant === "glow" || undefined}
      className={cn("surface-card", padded && "p-4 sm:p-5", className)}
      {...props}
    >
      {children}
    </div>
  );
}

/** En-tête de carte : icône optionnelle, titre, description, actions à droite. */
export function CardHeader({
  icon,
  title,
  description,
  actions,
  className,
  as: Heading = "h2",
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
  as?: "h2" | "h3";
}) {
  return (
    <div className={cn("flex gap-3", description ? "items-start" : "items-center", className)}>
      {icon ? <IconMedallion>{icon}</IconMedallion> : null}
      <div className="text-reflow flex-1">
        <Heading className="type-card text-foreground">{title}</Heading>
        {description ? <p className="type-meta mt-0.5">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/**
 * Emplacement d'icône : l'icône seule, à la couleur du texte. Plus de
 * médaillon en relief ; seules les teintes sémantiques gardent leur couleur.
 */
export function IconMedallion({ children, tone = "accent", size = "md", className }: { children: ReactNode; tone?: "accent" | "neutral" | "success" | "warning" | "danger" | "info"; size?: "sm" | "md" | "lg"; className?: string }) {
  const tones = {
    accent: "text-muted",
    neutral: "text-muted",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
    info: "text-info",
  } as const;
  const sizes = { sm: "size-5 [&_svg]:size-4", md: "size-5 [&_svg]:size-[18px]", lg: "size-6 [&_svg]:size-5" } as const;
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center [&_svg]:stroke-[1.5]", tones[tone], sizes[size], className)}>
      {children}
    </span>
  );
}

/** Séparateur interne de carte. */
export function CardDivider({ className }: { className?: string }) {
  return <hr className={cn("my-4 border-0 border-t border-border", className)} />;
}
