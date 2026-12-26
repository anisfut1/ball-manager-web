"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, Mail, Send, Unlink } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardDivider, CardHeader } from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/Badge";
import { useConfirm } from "@/components/ui/Dialog";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { dayAndMonth } from "@/lib/links-end";
import type { PublicAccessEntryDto } from "@/lib/api/tables";
import { invitedLabel, invitedRecently } from "@/features/tables/invitations";

/**
 * Accès d'un licencié à l'espace public, vu depuis sa fiche : comptes qui la suivent, sinon invitation à en créer un.
 * Mêmes données et mêmes actions que Tables → Accès publics (club_admin uniquement). `profileId` : ancre du formulaire
 * où ajouter l'adresse.
 */
export function LicencieAccessCard({ clubId, clubSlug, name, entry, linksEndOn, profileId }: { clubId: string; clubSlug: string; name: string; entry: PublicAccessEntryDto; linksEndOn: string | null; profileId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"invite" | "cut" | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const { accounts, inviteEmail, invitedAt, legacyLink, licencie } = entry;
  const hasAccount = accounts.length > 0;
  const invited = invitedRecently(invitedAt);

  async function run(key: "invite" | "cut", action: () => Promise<unknown>, fallback: string) {
    setBusy(key);
    setError(null);
    try {
      await action();
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : fallback);
    } finally {
      setBusy(null);
    }
  }

  async function cut() {
    const ok = await confirm({
      title: "Couper l'ancien lien ?",
      description: `Le lien personnel de ${name} cesse de fonctionner tout de suite, sur le site et dans l'app. Ses tables restent en place. ${hasAccount ? "Ses comptes ne changent pas." : "Il ou elle devra créer un compte pour revenir."}`,
      confirmLabel: "Couper le lien",
      destructive: true,
    });
    if (ok) await run("cut", () => browserApi.tables.resetPublicAccess(clubId, licencie.id), "Le lien n'a pas pu être coupé. Réessayez dans un instant.");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/public/${clubSlug}/connexion`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError(`Copie impossible. Le lien d'inscription est ${window.location.origin}/public/${clubSlug}/connexion`);
    }
  }

  const badge = hasAccount ? { tone: "success" as const, label: "Compte créé" } : legacyLink ? { tone: "warning" as const, label: "Ancien lien" } : { tone: "neutral" as const, label: "Pas de compte" };

  return (
    <Card>
      <CardHeader
        icon={<KeyRound />}
        title="Accès à son espace"
        description="Avec un compte : email et mot de passe"
        actions={
          <StatusBadge tone={badge.tone} size="sm">
            {badge.label}
          </StatusBadge>
        }
      />
      <CardDivider />
      <div className="flex flex-col gap-4 text-sm text-foreground">
        {hasAccount ? (
          <ul className="flex flex-col gap-2">
            {accounts.map((email) => (
              <li key={email} className="flex min-w-0 items-center gap-2">
                <Mail aria-hidden className="size-4 shrink-0 text-subtle" />
                <span className="truncate font-medium">{email}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {legacyLink ? (
          <p>
            {hasAccount ? "Un ancien lien personnel fonctionne aussi" : "Entre encore avec un ancien lien personnel"}
            {linksEndOn ? (
              <>
                , qui s&apos;arrêtera le <strong className="font-medium">{dayAndMonth(linksEndOn)}</strong>
              </>
            ) : null}
            .
          </p>
        ) : null}
        {!hasAccount && !legacyLink ? <p>Personne ne suit encore cette fiche{inviteEmail ? "." : ", et elle n'a pas d'adresse email. Ajoutez-la pour que l'accès soit immédiat."}</p> : null}
        {!hasAccount && legacyLink && !inviteEmail ? <p>Sa fiche n&apos;a pas d&apos;adresse email. Ajoutez-la pour l&apos;inviter.</p> : null}
        {!hasAccount && inviteEmail ? (
          <p className="flex min-w-0 items-center gap-2 text-muted">
            <Mail aria-hidden className="size-4 shrink-0 text-subtle" />
            <span className="min-w-0 truncate">
              Invitation à <span className="font-medium text-foreground">{inviteEmail}</span>
              {invitedAt ? `, ${invitedLabel(invitedAt)}` : ""}
            </span>
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {!hasAccount && inviteEmail ? (
            <Button variant="primary" size="sm" icon={<Send />} loading={busy === "invite"} disabled={busy !== null || invited} onClick={() => void run("invite", () => browserApi.tables.invite(clubId, licencie.id), "L'invitation n'a pas pu partir. Réessayez dans un instant.")}>
              {invited ? "Invitation envoyée" : "Inviter à créer son compte"}
            </Button>
          ) : null}
          {!hasAccount && !inviteEmail ? (
            <ButtonLink href={`#${profileId}`} variant="primary" size="sm" icon={<Mail />}>
              Ajouter son email
            </ButtonLink>
          ) : null}
          <Button variant="secondary" size="sm" icon={<Copy />} onClick={() => void copy()}>
            {copied ? "Copié" : "Copier le lien d'inscription"}
          </Button>
          {legacyLink ? (
            <Button variant="ghost" size="sm" icon={<Unlink />} loading={busy === "cut"} disabled={busy !== null} onClick={() => void cut()}>
              Couper l&apos;ancien lien
            </Button>
          ) : null}
        </div>
        {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
        <p className="type-meta">{hasAccount ? "Un autre parent peut créer son propre compte avec ce lien." : "Le lien d'inscription est le même pour tout le club. Il ne donne aucun accès à lui seul."}</p>
      </div>
      {confirmDialog}
    </Card>
  );
}
