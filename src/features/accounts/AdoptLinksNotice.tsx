"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { adoptPersonalLinks } from "./adopt-links";

/**
 * Compte ouvert par l'espace club sur un appareil où l'on suivait quelqu'un
 * avec un ancien lien personnel. Jamais ajouté d'office : l'ordinateur du club
 * peut garder le lien d'une autre famille. Sans cela, la personne suivie
 * disparaîtrait à la fin des liens (31 janvier 2027).
 */
export function AdoptLinksNotice() {
  const { clubSlug, hasLinksToAdopt, refresh } = usePublicIdentity();
  const [busy, setBusy] = useState(false);
  if (!hasLinksToAdopt) return null;
  return (
    <Notice tone="info" title="Une fiche n'est pas encore dans ton compte">
      <p>Elle est suivie sur cet appareil avec un ancien lien personnel, qui s&apos;arrête le 31 janvier 2027.</p>
      <Button
        className="mt-3"
        size="sm"
        variant="secondary"
        icon={<UserPlus />}
        loading={busy}
        onClick={() => {
          setBusy(true);
          void adoptPersonalLinks(clubSlug).finally(() => {
            setBusy(false);
            refresh();
          });
        }}
      >
        L&apos;ajouter à mon compte
      </Button>
    </Notice>
  );
}
