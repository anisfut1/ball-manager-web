"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/States";
import type { AdminAccountLinkDto } from "@/lib/api/accounts";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { PublicAccessEntryDto } from "@/lib/api/tables";
import { PersonRow } from "./PersonRow";
import { matches, SEARCH_FROM, SearchBox } from "./ToInvite";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

interface Person {
  id: string;
  firstName: string;
  lastName: string;
  accounts: readonly string[];
  links: AdminAccountLinkDto[];
}

/** Une personne, tous ses comptes. Un rattachement d'une fiche inactive n'est pas dans la liste des accès : on l'ajoute. */
function people(entries: readonly PublicAccessEntryDto[], links: readonly AdminAccountLinkDto[]): Person[] {
  const byId = new Map<string, Person>(entries.filter((e) => e.accounts.length > 0).map((e) => [e.licencie.id, { ...e.licencie, accounts: e.accounts, links: [] }]));
  for (const link of links) {
    const person = byId.get(link.licencieId) ?? { id: link.licencieId, firstName: link.firstName, lastName: link.lastName, accounts: [], links: [] };
    person.links.push(link);
    byId.set(link.licencieId, person);
  }
  return [...byId.values()].sort((a, b) => a.lastName.localeCompare(b.lastName, "fr") || a.firstName.localeCompare(b.firstName, "fr"));
}

/**
 * Personnes suivies par un compte. Le club garde la main : retirer un compte d'une personne (accès coupé, nouvelle demande
 * sans preuve bloquée), ou le retirer entier du club (supprimé s'il ne suit personne ailleurs). `links` : `null` en panne,
 * les adresses se lisent quand même.
 */
export function WithAccount({ clubId, clubSlug, entries, links }: { clubId: string; clubSlug: string; entries: readonly PublicAccessEntryDto[]; links: readonly AdminAccountLinkDto[] | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [confirm, confirmDialog] = useConfirm();
  const all = people(entries, links ?? []);
  const shown = all.filter((p) => matches(query, p.firstName, p.lastName, ...p.accounts, ...p.links.map((l) => l.email)));

  async function act(link: AdminAccountLinkDto, action: "remove" | "removeAccount") {
    const name = `${link.firstName} ${link.lastName}`;
    const who = link.email ?? "ce compte";
    const ok = await confirm(
      action === "remove"
        ? { title: `Retirer ${who} de ${name} ?`, description: `Ce compte n'aura plus accès à l'espace de ${link.firstName} et ne pourra pas le redemander sans preuve.`, confirmLabel: "Retirer", destructive: true }
        : { title: `Supprimer le compte ${who} ?`, description: "Il perd l'accès à tous les licenciés du club. S'il ne suit personne dans un autre club, le compte est supprimé définitivement.", confirmLabel: "Supprimer le compte", destructive: true },
    );
    if (!ok) return;
    setBusy(`${link.id}:${action}`);
    setError(null);
    setNotice(null);
    try {
      if (action === "remove") {
        await browserApi.accountLinks.remove(clubId, link.id);
        setNotice(`${who} n'a plus accès à l'espace de ${link.firstName}.`);
      } else {
        const { accountDeleted } = await browserApi.accountLinks.removeAccount(clubId, link.id);
        setNotice(accountDeleted ? `Le compte ${who} est supprimé.` : `Le compte ${who} ne suit plus personne dans le club. Il n'a pas été supprimé.`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Action impossible pour le moment.");
    } finally {
      setBusy(null);
    }
  }

  if (all.length === 0) return <EmptyState icon={<UserRound />} title="Aucun compte pour l'instant" description="Les personnes qui créent leur compte arrivent ici." />;
  return (
    <div className="flex flex-col gap-4">
      {all.length > SEARCH_FROM ? <SearchBox label="Chercher un compte" value={query} onChange={setQuery} /> : null}
      {links === null ? <Notice tone="warning">Retirer un compte est indisponible pour l&apos;instant.</Notice> : null}
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {notice ? <FormMessage tone="success">{notice}</FormMessage> : null}
      {shown.length === 0 ? (
        <p className="px-1 text-[15px] text-muted">Aucun compte avec ce nom ou cet email.</p>
      ) : (
        <ul aria-label="Avec un compte" className="surface-card divide-y divide-border px-5 sm:px-6">
          {shown.map((person) => {
            const count = Math.max(person.accounts.length, person.links.length);
            return (
              <PersonRow key={person.id} name={`${person.firstName} ${person.lastName}`} href={`/c/${clubSlug}/joueurs/${person.id}`} detail={`${count > 1 ? `${count} comptes : ` : ""}${[...new Set([...person.accounts, ...person.links.map((l) => l.email ?? "compte sans adresse")])].join(", ")}`}>
                {person.links.length ? (
                  <details className="group mt-1">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center pl-[50px] text-[15px] font-medium text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">{person.links.length > 1 ? "Gérer ces comptes" : "Gérer ce compte"}</summary>
                    <ul className="flex flex-col gap-4 pb-1 pl-[50px] pt-1">
                      {person.links.map((link) => (
                        <li key={link.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                          <span className="text-reflow min-w-0 basis-48 break-words text-sm text-muted">
                            {link.email ?? "Compte sans adresse"}, depuis le {dateFormat.format(new Date(link.createdAt))}
                          </span>
                          <span className="flex flex-wrap gap-2">
                            <Button loading={busy === `${link.id}:remove`} disabled={busy !== null} onClick={() => void act(link, "remove")}>
                              Retirer de {person.firstName}
                            </Button>
                            <Button variant="danger-ghost" loading={busy === `${link.id}:removeAccount`} disabled={busy !== null} onClick={() => void act(link, "removeAccount")}>
                              Supprimer le compte
                            </Button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </PersonRow>
            );
          })}
        </ul>
      )}
      {confirmDialog}
    </div>
  );
}
