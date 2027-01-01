import Link from "next/link";
import type { ReactNode } from "react";
import { PersonAvatar } from "@/components/ui/Avatar";

/** Une personne de la page Accès : son nom ouvre sa fiche, ce qu'on peut faire est à droite (dessous sur téléphone). */
export function PersonRow({ name, href, detail, warning, actions, children }: { name: string; href: string; detail: ReactNode; warning?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <li aria-label={name} className="py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Link href={href} className="focus-ring flex min-h-11 min-w-0 flex-1 basis-56 items-center gap-3.5 rounded-[var(--radius-md)]">
          <PersonAvatar name={name} />
          <span className="text-reflow min-w-0 flex-1">
            <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{name}</span>
            <span className="block break-words text-sm text-muted">{detail}</span>
            {warning ? <span className="block text-sm font-medium text-warning">{warning}</span> : null}
          </span>
        </Link>
        {actions ? <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">{actions}</div> : null}
      </div>
      {children}
    </li>
  );
}
