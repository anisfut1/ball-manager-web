import type { ReactNode } from "react";
import Link from "next/link";
import { PLATFORM_NAME } from "@/config/site";
import { BrandMark } from "@/components/brand/BrandMark";

/** Mise en page des écrans de compte (bienvenue, mot de passe oublié) — même identité que la page de connexion. */
export function AccountLayout({ eyebrow, title, lead, children }: { eyebrow?: string; title: ReactNode; lead?: ReactNode; children: ReactNode }) {
  return (
    <main id="main" className="flex min-h-dvh flex-1 flex-col px-4 py-7 sm:px-10">
      <Link href="/login" className="flex items-center gap-2.5 self-start">
        <BrandMark />
        <span className="text-[15px] font-semibold text-foreground">{PLATFORM_NAME}</span>
      </Link>
      <div className="enter mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-10">
        <header className="text-center">
          {eyebrow ? <p className="mb-1 text-[17px] text-muted">{eyebrow}</p> : null}
          <h1 className="type-title text-foreground">{title}</h1>
          {lead ? <p className="text-reflow mx-auto mt-2 max-w-[38ch] text-[17px] leading-snug text-muted">{lead}</p> : null}
        </header>
        <div className="mt-7 rounded-[var(--radius-xl)] bg-surface-raised p-5 sm:p-7">{children}</div>
      </div>
    </main>
  );
}
