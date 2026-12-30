"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/brand/BrandMark";

/** Bas de chaque page publique : l'application mobile. Masqué sur `/auth/…`, que l'app ouvre elle-même pour se connecter. */
export function PublicFooter({ badges }: { badges: ReactNode }) {
  if (usePathname().split("/").filter(Boolean)[2] === "auth") return null;
  return (
    <footer className="print:hidden border-t border-border">
      <div className="mx-auto flex w-full max-w-[var(--content-wide)] flex-col gap-4 px-4 pt-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-10 lg:py-6">
        <div className="flex items-center gap-3">
          <BrandMark className="size-11 shrink-0 rounded-[var(--radius-sm)]" />
          <div className="min-w-0">
            <p className="text-[15px] font-medium text-foreground">Ton club dans l&apos;application Ball Manager</p>
            <p className="text-[13px] text-muted">Convocations, présences et rappels sur ton téléphone</p>
          </div>
        </div>
        {badges}
      </div>
    </footer>
  );
}
