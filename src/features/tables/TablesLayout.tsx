import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** Page Tables des deux espaces (plan 42). Étroit : le podium en tête, puis les matchs. Dès 896 de contenu (menu de l'espace club déduit) : les matchs à gauche, ce qui est court à droite. */
export function TablesLayout({ side, children, foot }: { side: ReactNode; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-5 @4xl:grid-cols-[minmax(0,1fr)_340px] @4xl:grid-rows-[auto_1fr] @4xl:gap-x-6 @4xl:gap-y-4">
        <div className="flex min-w-0 flex-col gap-4 @4xl:col-start-2 @4xl:row-start-1">{side}</div>
        <div className="@container min-w-0 @4xl:col-start-1 @4xl:row-span-2 @4xl:row-start-1">{children}</div>
        {foot ? <div className="flex min-w-0 flex-col gap-4 @4xl:col-start-2 @4xl:row-start-2">{foot}</div> : null}
      </div>
    </div>
  );
}

/** « Accès », en bas pour l'administrateur : qui a son espace, demandes et invitations. */
export function AccessLink({ href }: { href: string }) {
  return (
    <Link href={href} data-interactive="true" className="surface-card row-link flex min-h-16 items-center gap-3 px-4 py-3 sm:px-5">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-foreground">Accès</span>
        <span className="text-reflow block text-sm text-muted">Qui a son espace, demandes et invitations</span>
      </span>
      <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
    </Link>
  );
}
