import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";
import { Ring } from "./Ring";

export type ButtonVariant = "primary" | "ink" | "secondary" | "outline" | "ghost" | "danger" | "danger-ghost" | "success";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "relative inline-flex max-w-full shrink-0 select-none items-center justify-center gap-2 rounded-full text-center font-semibold tracking-[-0.02em] transition-[background-color,border-color,color,transform] duration-[var(--duration-spring)] ease-[var(--ease-spring)] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 active:scale-[0.97] [&_svg]:shrink-0";

const INK = "bg-foreground text-surface-raised hover:bg-[color-mix(in_oklab,var(--foreground)_86%,#fff)]";
/** Gris : se voit sur une carte blanche comme sur le fond de page. */
const QUIET = "bg-[rgb(0_0_0/0.06)] text-foreground hover:bg-[rgb(0_0_0/0.09)]";

/** `primary` : l'action principale, une seule par bloc (REGLES_UI.md §1). Noire : la couleur du club n'habille plus les boutons. */
const variants: Record<ButtonVariant, string> = {
  primary: INK,
  ink: INK,
  secondary: QUIET,
  outline: QUIET,
  ghost: "text-muted hover:bg-[rgb(0_0_0/0.05)] hover:text-foreground",
  danger: "bg-danger text-white hover:bg-[color-mix(in_oklab,var(--danger)_88%,#000)]",
  "danger-ghost": "text-danger hover:bg-danger-soft",
  success: "bg-success text-white hover:bg-[color-mix(in_oklab,var(--success)_88%,#000)]",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 whitespace-nowrap px-4 text-sm [&_svg]:size-4",
  // hauteur minimale (et non fixe) : un libellé long passe à la ligne au lieu de déborder en mobile
  md: "min-h-11 px-5 py-2 text-[15px] leading-snug [&_svg]:size-[18px]",
  lg: "min-h-[50px] px-6 py-2.5 text-base leading-snug [&_svg]:size-5",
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

/** L'anneau prend la taille des icônes du bouton : sa largeur ne change pas quand il en a une. */
const RING_SIZES: Record<ButtonSize, string> = { sm: "size-4", md: "size-[18px]", lg: "size-5" };

export function Button({ variant, size, icon, iconRight, loading, className, children, disabled, type = "button", ...props }: CommonProps & ComponentProps<"button">) {
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={cn(buttonClasses({ variant, size, className }), loading && "disabled:opacity-100")} {...props}>
      {loading ? <Ring className={RING_SIZES[size ?? "md"]} /> : icon}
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
  sm: "size-9 [&_svg]:size-4",
  md: "size-11 [&_svg]:size-[18px]",
  lg: "size-[50px] [&_svg]:size-5",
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
