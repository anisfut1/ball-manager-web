import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** Page Tables des deux espaces (plan 42). Téléphone : le podium en tête, puis les matchs. Ordinateur : les matchs à gauche, ce qui est court à droite. */
export function TablesLayout({ side, children, foot }: { side: ReactNode; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:gap-x-6 lg:gap-y-4">
      <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1">{side}</div>
      <div className="@container min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">{children}</div>
      {foot ? <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-2">{foot}</div> : null}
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
