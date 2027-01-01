"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { UserCheck } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { FormMessage, Input } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/States";
import { useConfirm } from "@/components/ui/Dialog";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { dayAndMonth } from "@/lib/links-end";
import type { PublicAccessEntryDto } from "@/lib/api/tables";
import { invitedRecently, invitedLabel } from "@/features/tables/invitations";
import { PersonRow } from "./PersonRow";

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
/** Au-delà, on cherche. */
export const SEARCH_FROM = 8;
export const matches = (query: string, ...words: (string | null)[]) => plain(words.filter(Boolean).join(" ")).includes(plain(query.trim()));

/**
 * Personnes sans compte, à inviter : les anciens liens d'abord, ce sont eux qui perdront leur accès. Une invitation ne
 * contient aucun accès : la personne crée son compte avec l'adresse de sa fiche (ball-manager-back/docs/PUBLIC_TABLE_ACCESS.md).
 */
export function ToInvite({ clubId, clubSlug, entries, linksEndOn }: { clubId: string; clubSlug: string; entries: readonly PublicAccessEntryDto[]; linksEndOn: string | null }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const toInvite = entries.filter((e) => e.accounts.length === 0).sort((a, b) => Number(b.legacyLink) - Number(a.legacyLink));
  const legacyOnly = toInvite.filter((e) => e.legacyLink).length;
  const reachable = toInvite.filter((e) => e.inviteEmail && !invitedRecently(e.invitedAt));
  const shown = toInvite.filter((e) => matches(query, e.licencie.firstName, e.licencie.lastName, e.inviteEmail));

  async function run(key: string, action: () => Promise<string>) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      setNotice(await action());
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "L'invitation n'a pas pu partir. Réessayez dans un instant.");
    } finally {
      setBusy(null);
    }
  }

  async function inviteAll() {
    const addresses = new Set(reachable.map((e) => e.inviteEmail!.trim().toLowerCase())).size;
    const ok = await confirm({
      title: `Envoyer ${plural(addresses, "email", "emails")} ?`,
      description: `${reachable.length} personnes sans compte recevront une invitation à créer leur compte, à l'adresse de leur fiche. Une famille ne reçoit qu'un email.`,
      confirmLabel: "Envoyer les invitations",
    });
    if (!ok) return;
    await run("all", async () => {
      const { sent, failed } = await browserApi.tables.inviteAll(clubId);
      const done = plural(sent, "personne invitée", "personnes invitées");
      return failed > 0 ? `${done}. ${plural(failed, "invitation n'est pas partie", "invitations ne sont pas parties")} : réessayez dans quelques minutes.` : `${done}.`;
    });
  }

  function action(entry: PublicAccessEntryDto, name: string): ReactNode {
    if (invitedRecently(entry.invitedAt)) {
      return (
        <Button disabled>Déjà invité·e</Button>
      );
    }
    if (!entry.inviteEmail) {
      return (
        <ButtonLink href={`/c/${clubSlug}/joueurs/${entry.licencie.id}?ouvrir=coordonnees`} aria-label={`Ajouter l'email de ${name}`}>
          Ajouter son email
        </ButtonLink>
      );
    }
    return (
      <Button
        loading={busy === entry.licencie.id}
        disabled={busy !== null}
        aria-label={`Inviter ${name}`}
        onClick={() =>
          void run(entry.licencie.id, async () => {
            await browserApi.tables.invite(clubId, entry.licencie.id);
            return `Invitation envoyée à ${entry.inviteEmail}.`;
          })
        }
      >
        Inviter
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {linksEndOn && legacyOnly > 0 ? (
        <Notice tone="warning" title={`Les anciens liens personnels s'arrêtent le ${dayAndMonth(linksEndOn)}`}>
          {plural(legacyOnly, "personne n'entre", "personnes n'entrent")} encore qu&apos;avec un lien. Invitez-les à créer leur compte avant cette date.
        </Notice>
      ) : null}
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {notice ? (
        <Notice tone="success" live>
          {notice}
        </Notice>
      ) : null}
      {toInvite.length === 0 ? (
        <EmptyState icon={<UserCheck />} title={entries.length ? "Tout le monde a son compte" : "Personne dans le club"} description={entries.length ? "Personne à inviter pour l'instant." : "Les licenciés actifs arrivent ici."} />
      ) : (
        <>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            {toInvite.length > SEARCH_FROM ? <SearchBox label="Chercher une personne à inviter" value={query} onChange={setQuery} /> : null}
            {reachable.length > 1 ? (
              <Button variant="primary" size="lg" className="md:ml-auto md:min-h-[46px]" loading={busy === "all"} disabled={busy !== null} onClick={() => void inviteAll()}>
                Inviter tout le monde
              </Button>
            ) : null}
          </div>
          {toInvite.some((e) => invitedRecently(e.invitedAt)) ? <p className="px-1 text-[15px] text-muted">Une personne peut être invitée de nouveau 24 h après.</p> : null}
          {shown.length === 0 ? <p className="px-1 text-[15px] text-muted">Personne à inviter avec ce nom.</p> : null}
          {shown.length ? (
            <ul aria-label="À inviter" className="surface-card divide-y divide-border px-5 sm:px-6">
              {shown.map((entry) => {
                const name = `${entry.licencie.firstName} ${entry.licencie.lastName}`;
                return <PersonRow key={entry.licencie.id} name={name} href={`/c/${clubSlug}/joueurs/${entry.licencie.id}`} detail={entry.inviteEmail ? [entry.inviteEmail, entry.invitedAt ? invitedLabel(entry.invitedAt) : null].filter(Boolean).join(", ") : "Pas d'email sur sa fiche"} warning={entry.legacyLink ? "Ancien lien" : undefined} actions={action(entry, name)} />;
              })}
            </ul>
          ) : null}
        </>
      )}
      {confirmDialog}
    </div>
  );
}

export function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (next: string) => void }) {
  return <Input type="search" variant="soft" aria-label={label} placeholder="Nom ou email" value={value} onChange={(e) => onChange(e.target.value)} className="h-[50px] rounded-full bg-surface-raised px-5 md:h-[46px] md:w-80" />;
}
