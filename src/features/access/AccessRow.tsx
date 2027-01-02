import Link from "next/link";
import { ChevronRight, UserRoundPlus } from "lucide-react";
import type { AccountLinkQueueItemDto } from "@/lib/api/accounts";
import type { ClaimRequestDto } from "@/lib/api/tables";

/** « 6 demandes à traiter », en tête des joueurs : mène à la page Accès. `null` : lecture en panne. */
export function AccessRow({ href, queue, claims }: { href: string; queue: readonly AccountLinkQueueItemDto[] | null; claims: readonly ClaimRequestDto[] | null }) {
  const links = queue?.length ?? 0;
  const total = links + (claims?.length ?? 0);
  const failed = queue === null || claims === null;
  const detail = [
    claims?.length ? `${claims.length} demande${claims.length > 1 ? "s" : ""} d'accès` : null,
    links ? `${links} rattachement${links > 1 ? "s" : ""}` : null,
    failed ? "une partie indisponible" : null,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <Link href={href} className="surface-card row-link flex min-h-[72px] items-center gap-4 px-5 py-4">
      <UserRoundPlus aria-hidden strokeWidth={1.8} className="size-5 shrink-0 text-foreground" />
      <span className="text-reflow min-w-0 flex-1">
        <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{total ? `${total} demande${total > 1 ? "s" : ""} à traiter` : "Accès"}</span>
        <span className="block text-sm text-muted first-letter:uppercase">{detail || "Qui a son espace, qui reste à inviter"}</span>
      </span>
      <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-[18px] shrink-0 text-subtle" />
    </Link>
  );
}
