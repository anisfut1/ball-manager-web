"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Mail, Send, Users } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { PersonAvatar } from "@/components/ui/Avatar";
import { SectionHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { useConfirm } from "@/components/ui/Dialog";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { dayAndMonth } from "@/lib/links-end";
import type { PublicAccessEntryDto } from "@/lib/api/tables";
import { invitedRecently, invitedLabel } from "./invitations";

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/**
 * Qui entre dans l'espace public : les personnes sans compte d'abord, à inviter, puis les autres. `club_admin`
 * uniquement (voir la page). Une invitation ne contient aucun accès : la personne crée son compte avec l'adresse de sa
 * fiche (ball-manager-back/docs/PUBLIC_TABLE_ACCESS.md).
 */
export function PublicAccessList({ clubId, clubSlug, entries, linksEndOn }: { clubId: string; clubSlug: string; entries: PublicAccessEntryDto[]; linksEndOn: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  if (entries.length === 0) {
    return <EmptyState icon={<Users />} title="Aucun licencié actif" description="Rien à afficher, aucun licencié actif dans ce club" />;
  }

  const withAccount = entries.filter((e) => e.accounts.length > 0);
  // Les anciens liens d'abord : ce sont eux qui perdront leur accès.
  const toInvite = entries.filter((e) => e.accounts.length === 0).sort((a, b) => Number(b.legacyLink) - Number(a.legacyLink));
  const legacyOnly = toInvite.filter((e) => e.legacyLink).length;
  const reachable = toInvite.filter((e) => e.inviteEmail && !invitedRecently(e.invitedAt));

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
        <StatusBadge tone="info" size="sm">
          Invité
        </StatusBadge>
      );
    }
    if (!entry.inviteEmail) {
      return (
        <ButtonLink href={`/c/${clubSlug}/joueurs/${entry.licencie.id}`} variant="ghost" size="sm" icon={<Mail />} aria-label={`Ajouter l'email de ${name}`}>
          Ajouter
        </ButtonLink>
      );
    }
    return (
      <Button
        variant="secondary"
        size="sm"
        icon={<Send />}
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
    <>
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
      {toInvite.length > 0 ? (
        <section className="flex flex-col gap-3">
          <SectionHeader
            title={`À inviter · ${toInvite.length}`}
            description="Sans compte pour l'instant"
            action={
              reachable.length > 1 ? (
                <Button variant="secondary" size="sm" icon={<Send />} loading={busy === "all"} disabled={busy !== null} onClick={() => void inviteAll()}>
                  Inviter tout le monde
                </Button>
              ) : null
            }
          />
          <ul className="surface-card divide-y divide-border overflow-hidden">
            {toInvite.map((entry) => {
              const name = `${entry.licencie.firstName} ${entry.licencie.lastName}`;
              const meta = [entry.legacyLink ? "Ancien lien" : null, entry.invitedAt ? invitedLabel(entry.invitedAt) : (entry.inviteEmail ?? "Pas d'email sur sa fiche")].filter(Boolean).join(" · ");
              return (
                <Row key={entry.licencie.id} name={name} meta={meta}>
                  {action(entry, name)}
                </Row>
              );
            })}
          </ul>
        </section>
      ) : null}
      {withAccount.length > 0 ? (
        <section className="flex flex-col gap-3">
          <SectionHeader title={`Avec un compte · ${withAccount.length}`} />
          <ul className="surface-card divide-y divide-border overflow-hidden">
            {withAccount.map((entry) => (
              <Row key={entry.licencie.id} name={`${entry.licencie.firstName} ${entry.licencie.lastName}`} meta={entry.accounts.length > 1 ? `${entry.accounts.length} comptes : ${entry.accounts.join(", ")}` : entry.accounts[0]!}>
                {/* Au téléphone, le titre de la section le dit déjà : la place va aux adresses. */}
                <span className="hidden sm:block">
                  <StatusBadge tone="success" icon={<Check />} size="sm">
                    Compte créé
                  </StatusBadge>
                </span>
              </Row>
            ))}
          </ul>
        </section>
      ) : null}
      {confirmDialog}
    </>
  );
}

function Row({ name, meta, children }: { name: string; meta: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <PersonAvatar name={name} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium text-foreground">{name}</span>
        <span className="type-meta truncate">{meta}</span>
      </div>
      {children}
    </li>
  );
}
