import { CountUp } from "@/components/motion/CountUp";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "./cn";

/**
 * Chiffre clé : libellé, chiffre, contexte. Pas d'icône ni de décor.
 * N'affiche que des valeurs réelles : `value` null donne un tiret et `emptyHint`.
 */
export function StatCard({
  label,
  value,
  hint,
  href,
  tone = "accent",
  emptyHint,
  bare,
  className,
}: {
  label: string;
  value: ReactNode | null;
  /** Ignoré : les chiffres clés n'ont plus d'icône. Gardé pour compatibilité. */
  icon?: ReactNode;
  hint?: ReactNode;
  href?: string;
  tone?: "accent" | "neutral" | "success" | "warning" | "danger" | "info";
  emptyHint?: string;
  /** Sans carte : à poser dans un bandeau de chiffres (StatStrip). */
  bare?: boolean;
  className?: string;
}) {
  const body = (
    <>
      <p className="text-[15px] font-medium text-muted">{label}</p>
      <p className={cn("type-numeric mt-2.5 text-[46px] leading-none tracking-[-0.05em]", tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : "text-foreground")}>{typeof value === "number" ? <CountUp value={value} /> : (value ?? "—")}</p>
      {value === null && emptyHint ? <p className="type-meta mt-2">{emptyHint}</p> : hint ? <div className="type-meta mt-2">{hint}</div> : null}
      {href ? <ChevronRight aria-hidden className="absolute right-4 top-5 size-[18px] text-subtle transition-colors duration-[var(--duration-base)] group-hover:text-foreground" /> : null}
    </>
  );
  const frame = bare ? "relative flex flex-col p-5 sm:p-6" : "surface-card flex flex-col p-5 sm:p-6";
  if (href) {
    return (
      <Link href={href} data-interactive="true" className={cn(frame, "group", bare && "transition-colors duration-[var(--duration-base)] hover:bg-surface-hover", className)}>
        {body}
      </Link>
    );
  }
  return <div className={cn(frame, className)}>{body}</div>;
}

/** Bandeau de chiffres clés : une seule carte, cellules séparées par des filets. */
export function StatStrip({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={label} className={cn("surface-card grid grid-cols-2 overflow-hidden lg:grid-cols-4 [&>*]:border-border [&>*:nth-child(2n)]:border-l lg:[&>*:nth-child(n)]:border-l lg:[&>*:first-child]:border-l-0 [&>*:nth-child(n+3)]:border-t lg:[&>*:nth-child(n+3)]:border-t-0", className)}>
      {children}
    </section>
  );
}
