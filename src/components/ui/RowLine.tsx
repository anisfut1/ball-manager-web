"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";

type Target = { onOpen: () => void; href?: never; external?: never } | { href: string; /** Hors de l'espace du club : nouvel onglet. */ external?: boolean; onOpen?: never };

/**
 * Ligne d'une page qui se lit (REGLES_UI.md) : un nom, ce qui est réglé, et un toucher ouvre le panneau ou la page.
 * `aside` : un état ou une couleur, avant le chevron. À mettre dans une liste `surface-card divide-y`.
 */
export function RowLine({ icon, title, detail, aside, children, ...target }: { icon?: ReactNode; title: string; detail?: ReactNode; aside?: ReactNode; children?: ReactNode } & Target) {
  const className = "focus-ring row-link flex min-h-16 w-full items-center gap-4 py-3 text-left";
  const Arrow = target.external ? ExternalLink : ChevronRight;
  const content = (
    <>
      {icon ? (
        <span aria-hidden className="inline-flex shrink-0 text-foreground [&_svg]:size-5 [&_svg]:stroke-[1.8]">
          {icon}
        </span>
      ) : null}
      <span className="text-reflow min-w-0 flex-1">
        <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{title}</span>
        {detail ? <span className="block text-sm text-muted">{detail}</span> : null}
        {children}
      </span>
      {aside}
      <Arrow aria-hidden strokeWidth={1.75} className="row-chevron size-[18px] shrink-0 text-subtle" />
    </>
  );
  return (
    <li>
      {target.href !== undefined ? (
        <Link href={target.href} className={className} {...(target.external ? { target: "_blank", rel: "noopener" } : {})}>
          {content}
          {target.external ? <span className="sr-only">(nouvel onglet)</span> : null}
        </Link>
      ) : (
        <button type="button" onClick={target.onOpen} className={className}>
          {content}
        </button>
      )}
    </li>
  );
}
