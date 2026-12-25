"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Hourglass, ShieldAlert, Unlink, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { FormMessage } from "@/components/ui/Field";
import { PersonAvatar } from "@/components/ui/Avatar";
import { useConfirm } from "@/components/ui/Dialog";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/errors";
import type { AccountLinkQueueItemDto } from "@/lib/api/accounts";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" });

const ERROR_MESSAGES: Record<string, string> = {
  STAFF_LINK_REQUIRES_ADMIN: "Seul un administrateur peut valider cette fiche.",
  SELF_DECISION: "Vous ne pouvez pas valider votre propre demande.",
  LINK_NOT_PENDING: "Cette demande a déjà été traitée.",
};

type Action = "accept" | "refuse" | "remove";

/**
 * « Demandes de rattachement » : un compte qui demande à suivre un licencié sans
 * preuve reste EN ATTENTE jusqu'à la décision du club (valider ou refuser). Les
 * anciens rattachements sans preuve restent actifs : le club peut les confirmer ou
 * les retirer. Réservé à `club_admin` et `correspondant_club` (la page ne l'affiche
 * qu'à eux ; `items` vaut `null` si le chargement a échoué : message d'erreur, jamais
 * un faux « Aucune demande »). Seuls le nom de la fiche, l'e-mail du COMPTE demandeur et la date sont
 * montrés : jamais date de naissance, téléphone ni e-mail de la fiche.
 */
export function AccountLinkQueue({ clubId, items, embedded = false }: { clubId: string; items: AccountLinkQueueItemDto[] | null; /** Dans une carte déjà dépliable : contenu direct, sans second repli. */ embedded?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  // L'état replié/déplié vit ici : il survit à `router.refresh()` tant que l'utilisateur reste sur la page.
  const [open, setOpen] = useState(embedded);
  const [pendingOpen, setPendingOpen] = useState(true);
  const [noProofOpen, setNoProofOpen] = useState(false);
  const pendingItems = (items ?? []).filter((i) => i.status === "pending");
  const noProofItems = (items ?? []).filter((i) => i.status !== "pending");
  const hasItems = pendingItems.length + noProofItems.length > 0;

  async function act(item: AccountLinkQueueItemDto, action: Action) {
    const name = `${item.firstName} ${item.lastName}`;
    if (action === "refuse" || action === "remove") {
      const ok = await confirm(
        action === "refuse"
          ? { title: `Refuser la demande pour ${name} ?`, description: "Ce compte n'aura aucun accès et ne pourra pas redemander ce rattachement sans preuve.", confirmLabel: "Refuser", destructive: true }
          : { title: `Retirer ce rattachement à ${name} ?`, description: "Ce compte n'aura plus accès à cette fiche et ne pourra pas le redemander sans preuve.", confirmLabel: "Retirer", destructive: true },
      );
      if (!ok) return;
    }
    setBusy(`${item.id}:${action}`);
    setError(null);
    try {
      if (action === "remove") await browserApi.accountLinks.remove(clubId, item.id);
      else await browserApi.accountLinks.decide(clubId, item.id, action);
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

  function renderItem(item: AccountLinkQueueItemDto) {
    const name = `${item.firstName} ${item.lastName}`;
          const pending = item.status === "pending";
          const locked = busy !== null;
          return (
            <li key={item.id} aria-label={name} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <PersonAvatar name={name} size="sm" />
              <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-medium text-foreground">{name}</span>
                  {pending ? <StatusBadge tone="info" size="sm" icon={<Hourglass />}>En attente</StatusBadge> : <StatusBadge tone="warning" size="sm">Sans preuve</StatusBadge>}
                  {item.isStaff ? <StatusBadge tone="danger" size="sm" icon={<ShieldAlert />}>Droits de gestion</StatusBadge> : null}
                </div>
                <span className="type-meta truncate">
                  Compte : {item.requesterEmail ?? "sans adresse"} · {pending ? "demandé" : "depuis"} le {dateFormat.format(new Date(item.createdAt))}
                </span>
                {item.isStaff ? <span className="type-meta text-warning">Cette fiche donne des droits de gestion : seul un administrateur peut valider.</span> : null}
              </div>
              {item.canDecide ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" icon={<Check />} loading={busy === `${item.id}:accept`} disabled={locked} aria-label={pending ? `Valider la demande pour ${name}` : `Confirmer le rattachement de ${name}`} onClick={() => void act(item, "accept")}>
                    {pending ? "Valider" : "Confirmer"}
                  </Button>
                  {pending ? (
                    <Button size="sm" variant="ghost" icon={<X />} loading={busy === `${item.id}:refuse`} disabled={locked} aria-label={`Refuser la demande pour ${name}`} onClick={() => void act(item, "refuse")}>
                      Refuser
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" icon={<Unlink />} loading={busy === `${item.id}:remove`} disabled={locked} aria-label={`Retirer le rattachement de ${name}`} onClick={() => void act(item, "remove")}>
                      Retirer
                    </Button>
                  )}
                </div>
              ) : null}
            </li>
          );
  }

  function group(id: string, label: string, list: AccountLinkQueueItemDto[], expanded: boolean, toggle: () => void) {
    if (list.length === 0) return null;
    return (
      <div className="flex flex-col gap-2">
        <button type="button" aria-expanded={expanded} aria-controls={id} onClick={toggle} className="focus-ring flex w-full items-center justify-between gap-2 rounded-md px-1 py-1 text-left text-sm font-medium text-foreground">
          {label} ({list.length})
          <ChevronDown aria-hidden className={`size-4 transition-transform duration-150 ${expanded ? "rotate-180" : ""}`} />
        </button>
        {expanded ? (
          <ul id={id} className="surface-card divide-y divide-border overflow-hidden">
            {list.map(renderItem)}
          </ul>
        ) : null}
      </div>
    );
  }

  const title = (
    <>
      <span aria-hidden className="inline-flex text-subtle [&_svg]:size-4 [&_svg]:stroke-[1.5]"><Hourglass /></span>
      Demandes de rattachement
    </>
  );

  return (
    <section aria-labelledby="account-link-queue-title" className="flex flex-col gap-3">
      <div className="text-reflow">
        <h2 id="account-link-queue-title" className="type-section text-foreground">
          {items !== null && hasItems && !embedded ? (
            <button type="button" aria-expanded={open} aria-controls="account-link-queue-body" onClick={() => setOpen((v) => !v)} className="focus-ring flex w-full flex-wrap items-center gap-2 rounded-md text-left">
              <span className="flex items-center gap-2">{title}</span>
              {pendingItems.length > 0 ? <StatusBadge tone="info" size="sm">{pendingItems.length} en attente</StatusBadge> : null}
              {noProofItems.length > 0 ? <StatusBadge tone="warning" size="sm">{noProofItems.length} sans preuve</StatusBadge> : null}
              <ChevronDown aria-hidden className={`ml-auto size-4 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
            </button>
          ) : (
            <span className="flex items-center gap-2">{title}</span>
          )}
        </h2>
        {items === null ? null : hasItems ? (
          <p className="type-meta mt-0.5">{embedded ? "Des comptes veulent suivre un licencié : validez ou refusez." : "Ouvrez pour valider ou refuser les demandes des comptes qui veulent suivre un licencié."}</p>
        ) : (
          <p className="type-meta mt-0.5">Aucune demande</p>
        )}
      </div>
      {items === null ? <FormMessage tone="danger">Impossible de charger les demandes de rattachement. Réessayez dans un instant.</FormMessage> : null}
      {items !== null && hasItems && open ? (
        <div id="account-link-queue-body" className="flex flex-col gap-3">
          {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
          {group("account-link-queue-pending", "En attente", pendingItems, pendingOpen, () => setPendingOpen((v) => !v))}
          {group("account-link-queue-noproof", "Sans preuve", noProofItems, noProofOpen, () => setNoProofOpen((v) => !v))}
        </div>
      ) : null}
      {confirmDialog}
    </section>
  );
}
