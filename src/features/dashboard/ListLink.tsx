import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** « Tous › » à droite d'un titre. `name` : le libellé complet, pour qui n'a pas le titre sous les yeux. */
export function ListLink({ href, label, name }: { href: string; label: string; name: string }) {
  return (
    <Link href={href} aria-label={name} className="-my-2.5 inline-flex min-h-11 items-center gap-1 text-[15px] font-medium text-muted hover:text-foreground">
      {label}
      <ChevronRight aria-hidden className="size-4" />
    </Link>
  );
}
