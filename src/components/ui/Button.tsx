import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";

export type ButtonVariant = "primary" | "ink" | "secondary" | "outline" | "ghost" | "danger" | "danger-ghost" | "success";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "relative inline-flex max-w-full shrink-0 select-none items-center justify-center gap-2 text-center font-medium transition-[background-color,border-color,color,transform] duration-[var(--duration-spring)] ease-[var(--ease-spring)] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 active:scale-[0.94] [&_svg]:shrink-0";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-ink hover:bg-accent-hover",
  ink: "bg-foreground text-surface-raised hover:bg-[color-mix(in_oklab,var(--foreground)_86%,#fff)]",
  secondary: "border border-border-strong bg-surface-raised text-foreground hover:bg-surface-hover",
  outline: "border border-border-strong bg-transparent text-foreground hover:bg-surface-raised",
  ghost: "text-muted hover:bg-surface-muted hover:text-foreground",
  danger: "bg-danger text-white hover:bg-[color-mix(in_oklab,var(--danger)_88%,#000)]",
  "danger-ghost": "text-danger hover:bg-danger-soft",
  success: "bg-success text-white hover:bg-[color-mix(in_oklab,var(--success)_88%,#000)]",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 whitespace-nowrap rounded-[var(--radius-sm)] px-3 text-[13px] [&_svg]:size-4",
  // hauteur minimale (et non fixe) : un libellé long passe à la ligne au lieu de déborder en mobile
  md: "min-h-11 rounded-[var(--radius-sm)] px-4 py-2 text-sm leading-snug sm:min-h-10 [&_svg]:size-4",
  lg: "min-h-12 rounded-[var(--radius-sm)] px-5 py-2.5 text-[15px] leading-snug [&_svg]:size-[18px]",
};

export function buttonClasses({ variant = "secondary", size = "md", className }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}): string {
  return cn(base, variants[variant], sizes[size], className);
}

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconRight?: ReactNode;
  loading?: boolean;
}

export function Button({ variant, size, icon, iconRight, loading, className, children, disabled, type = "button", ...props }: CommonProps & ComponentProps<"button">) {
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClasses({ variant, size, className })} {...props}>
      {loading ? <Loader2 className="animate-spin" aria-hidden /> : icon}
      {children}
      {iconRight}
    </button>
  );
}

export function ButtonLink({ variant, size, icon, iconRight, className, children, ...props }: Omit<CommonProps, "loading"> & ComponentProps<typeof Link>) {
  return (
    <Link className={buttonClasses({ variant, size, className })} {...props}>
      {icon}
      {children}
      {iconRight}
    </Link>
  );
}

const iconSizes: Record<ButtonSize, string> = {
  sm: "size-9 rounded-[var(--radius-sm)] [&_svg]:size-4",
  md: "size-11 rounded-[var(--radius-sm)] sm:size-10 [&_svg]:size-[18px]",
  lg: "size-12 rounded-[var(--radius-sm)] [&_svg]:size-5",
};

/** Bouton icône seul : `label` est obligatoire (nom accessible). */
export function IconButton({
  label,
  variant = "ghost",
  size = "md",
  className,
  children,
  type = "button",
  ...props
}: { label: string; variant?: ButtonVariant; size?: ButtonSize } & Omit<ComponentProps<"button">, "aria-label">) {
  return (
    <button type={type} aria-label={label} title={label} className={cn(base, variants[variant], iconSizes[size], "px-0", className)} {...props}>
      {children}
    </button>
  );
}
