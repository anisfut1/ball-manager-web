"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/Field";
import { SectionHeader } from "@/components/ui/PageHeader";
import { PersonRow } from "@/features/access/PersonRow";
import { useConfirm } from "@/components/ui/Dialog";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/errors";
import type { AccountLinkQueueItemDto } from "@/lib/api/accounts";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });

const ERROR_MESSAGES: Record<string, string> = {
  STAFF_LINK_REQUIRES_ADMIN: "Seul un administrateur peut accepter pour cette fiche.",
  SELF_DECISION: "Vous ne pouvez pas accepter votre propre demande.",
  LINK_NOT_PENDING: "Cette demande a déjà été traitée.",
};

type Action = "accept" | "refuse" | "remove";

/**
 * Rattachements à vérifier : un compte qui demande à suivre quelqu'un sans preuve reste EN ATTENTE jusqu'à la décision du
 * club. Les anciens rattachements sans preuve restent actifs : le club les confirme ou les retire. Réservé à `club_admin`
 * et `correspondant_club`. Seuls le nom de la fiche, l'email du COMPTE demandeur et la date sont montrés : jamais date de
 * naissance, téléphone ni email de la fiche.
 */
export function AccountLinkQueue({ clubId, clubSlug, items, onDone }: { clubId: string; clubSlug: string; /** Message une fois la ligne partie. */ onDone: (message: string) => void; items: readonly AccountLinkQueueItemDto[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  // Ceux qui attendent une réponse d'abord.
  const sorted = [...items].sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));

  async function act(item: AccountLinkQueueItemDto, action: Action) {
    const name = `${item.firstName} ${item.lastName}`;
    const ok = await confirm(
      action === "accept"
        ? { title: `Accepter le rattachement à ${name} ?`, description: `${item.requesterEmail ?? "Ce compte"} ${item.status === "active" ? "suit déjà cette fiche : vous confirmez que c'est normal." : "aura accès à cette fiche."}${item.isStaff ? " Elle donne des droits de gestion dans le club." : ""}`, confirmLabel: "Accepter" }
        : action === "refuse"
        ? { title: `Refuser la demande pour ${name} ?`, description: "Ce compte n'aura aucun accès et ne pourra pas redemander ce rattachement sans preuve.", confirmLabel: "Refuser", destructive: true }
        : { title: `Retirer ce rattachement à ${name} ?`, description: "Ce compte n'aura plus accès à cette fiche et ne pourra pas le redemander sans preuve.", confirmLabel: "Retirer", destructive: true },
    );
    if (!ok) return;
    setBusy(`${item.id}:${action}`);
    setError(null);
    try {
      if (action === "remove") await browserApi.accountLinks.remove(clubId, item.id);
      else await browserApi.accountLinks.decide(clubId, item.id, action);
      onDone(action === "accept" ? `Accès accepté pour ${name}` : action === "refuse" ? `Demande refusée pour ${name}` : `Compte retiré de ${name}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(ERROR_MESSAGES[err.code] ?? err.message);
        if (err.code === "LINK_NOT_PENDING") router.refresh();
      } else {
        setError("Action impossible pour le moment.");
      }
    } finally {
      setBusy(null);
    }
  }

  if (items.length === 0) return null;
  return (
    <section aria-labelledby="links-queue" className="flex flex-col gap-3">
      <SectionHeader id="links-queue" title={`${items.length} rattachement${items.length > 1 ? "s" : ""}`} description="Des comptes veulent suivre quelqu'un du club" className="px-1" />
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      <ul className="surface-card divide-y divide-border px-5 sm:px-6">
        {sorted.map((item) => {
          const name = `${item.firstName} ${item.lastName}`;
          const pending = item.status === "pending";
          const locked = busy !== null;
          return (
            <PersonRow
              key={item.id}
              name={name}
              href={`/c/${clubSlug}/joueurs/${item.licencieId}`}
              detail={`${pending ? "Demandé" : "Suivi·e"} par ${item.requesterEmail ?? "un compte sans adresse"}, ${pending ? "le" : "depuis le"} ${dateFormat.format(new Date(item.createdAt))}`}
              warning={[item.isStaff ? "Cette fiche donne des droits de gestion : seul un administrateur peut accepter" : null, pending ? null : "Sans preuve : à vérifier"].filter(Boolean).join(". ") || undefined}
              actions={
                item.canDecide ? (
                  <>
                    <Button loading={busy === `${item.id}:accept`} disabled={locked} aria-label={`Accepter, ${name}`} onClick={() => void act(item, "accept")}>
                      Accepter
                    </Button>
                    {/* Un rattachement déjà actif ne se refuse pas : il se retire. */}
                    <Button loading={busy === `${item.id}:${pending ? "refuse" : "remove"}`} disabled={locked} aria-label={`${pending ? "Refuser" : "Retirer"}, ${name}`} onClick={() => void act(item, pending ? "refuse" : "remove")}>
                      {pending ? "Refuser" : "Retirer"}
                    </Button>
                  </>
                ) : undefined
              }
            />
          );
        })}
      </ul>
      {confirmDialog}
    </section>
  );
}
