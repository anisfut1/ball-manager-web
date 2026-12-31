"use client";

import { useState, type ComponentProps } from "react";
import { cn } from "./cn";

/**
 * Code reçu par email : six cases à l'écran, UN seul champ dessous. Coller le
 * code, le remplissage proposé par le téléphone et les lecteurs d'écran
 * marchent donc comme dans un champ ordinaire.
 */
export function CodeInput({ value, onChange, length = 6, className, ...props }: { value: string; onChange: (code: string) => void; length?: number } & Omit<ComponentProps<"input">, "value" | "onChange" | "maxLength" | "type">) {
  const [focused, setFocused] = useState(false);
  const current = Math.min(value.length, length - 1);
  return (
    <span className={cn("relative block", className)}>
      <span aria-hidden className="grid gap-[7px]" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
        {Array.from({ length }, (_, i) => (
          <span key={i} data-code-cell className={cn("type-numeric flex h-[60px] items-center justify-center rounded-2xl bg-surface-muted text-[26px] text-foreground", focused && i === current && "shadow-[inset_0_0_0_2px_var(--foreground)]")}>
            {value[i] ?? ""}
          </span>
        ))}
      </span>
      <input
        {...props}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern={`\\d{${length}}`}
        value={value}
        // Un code collé avec des espaces ou un tiret : seuls les chiffres comptent.
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        className="absolute inset-0 size-full rounded-2xl bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
      />
    </span>
  );
}
