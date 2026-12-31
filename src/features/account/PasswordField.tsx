"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";
import { Field, Input } from "@/components/ui/Field";

export function PasswordField({ label, name, value, onChange, autoComplete, hint, error, className }: { label: string; name: string; value: string; onChange: (v: string) => void; autoComplete: string; hint?: string; error?: string; className?: string }) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} required hint={hint} error={error}>
      {(props) => (
        <span className="relative flex">
          <Input {...props} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} variant="soft" className={cn("pr-24", className)} />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            aria-pressed={show}
            className="absolute inset-y-0 right-0 inline-flex min-w-11 items-center rounded-[var(--radius-md)] px-4 text-[15px] font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:-outline-offset-2"
          >
            {show ? "Masquer" : "Afficher"}
          </button>
        </span>
      )}
    </Field>
  );
}
