"use client";

import { useState } from "react";
import { Hourglass, Users } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { AccountLinkQueue } from "@/features/accounts/AccountLinkQueue";
import { AccountLinksPanel } from "@/features/accounts/AccountLinksPanel";
import { ClaimRequestsPanel } from "@/features/tables/ClaimRequestsPanel";
import type { AccountLinkQueueItemDto, AdminAccountLinkDto } from "@/lib/api/accounts";
import type { ClaimRequestDto } from "@/lib/api/tables";
import type { LicenceImportStatusDto } from "@/lib/api/licencies";
import { LicenceImportPanel } from "./LicenceImportPanel";
import { ToolRow } from "./ToolRow";

/**
 * Gestion de la page Joueurs en une carte (plan 28) : demandes, FBI, comptes.
 * Repliée, elle dit seulement ce qui attend ; la liste vient tout de suite après.
 * `import: undefined` et `links: undefined` : réservés à l'admin.
 */
export function ManagementCard({
  clubId,
  clubSlug,
  queue,
  claims,
  links,
  fbi,
}: {
  clubId: string;
  clubSlug: string;
  /** `null` : lecture en échec. */
  queue: AccountLinkQueueItemDto[] | null;
  claims: ClaimRequestDto[];
  links?: AdminAccountLinkDto[];
  fbi?: { status: LicenceImportStatusDto | null };
}) {
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const pending = (queue ?? []).filter((i) => i.status === "pending").length + claims.length;
  const noProof = (queue ?? []).filter((i) => i.status !== "pending").length;
  const hint = [
    queue === null ? "Une partie n'a pas pu être lue" : null,
    pending ? `${pending} personne${pending > 1 ? "s attendent" : " attend"} votre réponse` : null,
    noProof ? `${noProof} rattachement${noProof > 1 ? "s" : ""} sans preuve à vérifier` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <section aria-label="Gestion des joueurs" className="surface-card divide-y divide-border overflow-hidden">
      <ToolRow
        icon={<Hourglass />}
        title="Demandes à traiter"
        hint={hint || "Aucune demande"}
        badge={
          pending ? (
            <StatusBadge size="sm" tone="info">
              {pending}
            </StatusBadge>
          ) : null
        }
        open={requestsOpen}
        onToggle={() => setRequestsOpen((v) => !v)}
      >
        <AccountLinkQueue clubId={clubId} items={queue} embedded />
        <ClaimRequestsPanel clubId={clubId} requests={claims} />
      </ToolRow>
      {fbi ? <LicenceImportPanel clubId={clubId} clubSlug={clubSlug} initialStatus={fbi.status} /> : null}
      {links?.length ? (
        <ToolRow icon={<Users />} title="Comptes rattachés" hint={`${links.length} compte${links.length > 1 ? "s suivent" : " suit"} un joueur`} open={linksOpen} onToggle={() => setLinksOpen((v) => !v)}>
          <AccountLinksPanel clubId={clubId} links={links} />
        </ToolRow>
      ) : null}
    </section>
  );
}
