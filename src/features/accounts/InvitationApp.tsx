"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { ClubLogo } from "@/components/ui/Logo";
import { usePublicIdentity } from "@/features/public/PublicIdentityProvider";
import { AccountUnreachable } from "./AccountUnreachable";
import { AccountAuthForm } from "./AccountAuthForm";
import { getAccountAccessToken } from "@/lib/account/client";
import { acceptInvite } from "@/lib/api/accounts";
import { ApiError } from "@/lib/api/errors";

function subscribeHash(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** Code mémorisé : l'URL est nettoyée après acceptation, sans perdre le code affiché. */
let lastCode: string | null = null;
function readHashCode(): string {
  const fromHash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
  if (/^[A-Za-z0-9_-]{16,64}$/.test(fromHash)) lastCode = fromHash;
  return lastCode ?? "";
}

/**
 * `/public/{slug}/invitation#<code>` — invitation d'un proche : on se
 * connecte (ou on crée son compte), puis le licencié est ajouté au compte.
 * Le code reste dans le fragment de l'URL : jamais envoyé au serveur web.
 */
export function InvitationApp({ clubSlug }: { clubSlug: string }) {
  const { account, club, refresh, accountUnreachable } = usePublicIdentity();
  const router = useRouter();
  // Code lu dans le fragment côté navigateur seulement (`null` au rendu serveur, `""` s'il est invalide).
  const code = useSyncExternalStore(subscribeHash, readHashCode, () => null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    if (!code) return;
    setBusy(true);
    setError(null);
    try {
      const accessToken = await getAccountAccessToken(clubSlug);
      if (!accessToken) {
        refresh();
        return;
      }
      await acceptInvite(clubSlug, accessToken, code);
      window.history.replaceState(null, "", window.location.pathname);
      refresh();
      router.replace(`/public/${clubSlug}/accueil`);
    } catch (err) {
      setError(err instanceof ApiError && err.status < 500 ? err.message : "Impossible pour le moment. Réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  if (code === "") {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-6">
        <Notice tone="warning" title="Invitation introuvable">
          Ce lien est incomplet. Demande à ton proche de te le renvoyer
        </Notice>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-6">
      <header className="flex flex-col items-center text-center">
        <ClubLogo name={club.name} src={club.logoUrl} size="xl" />
        <h1 className="type-title mt-5 text-foreground">Un proche t&apos;invite</h1>
        <p className="mt-2 max-w-[34ch] text-[17px] leading-snug text-muted">Suis un licencié de {club.name} avec ton propre compte</p>
      </header>
      <Card className="flex flex-col gap-4 rounded-[var(--radius-xl)]">
        {account ? (
          <>
            <p className="text-[15px] leading-relaxed text-muted">
              Connecté avec <span className="font-medium text-foreground">{account.email}</span>.
            </p>
            {error ? (
              <Notice tone="danger" live>
                {error}
              </Notice>
            ) : null}
            <Button variant="primary" size="lg" loading={busy} onClick={() => void accept()} disabled={!code}>
              Accepter l&apos;invitation
            </Button>
          </>
        ) : account === null ? (
          <>
            {accountUnreachable ? <AccountUnreachable onRetry={refresh} /> : <AccountAuthForm clubSlug={clubSlug} intro="L'invitation est acceptée dès que tu es connecté·e" onAuthenticated={accept} />}
            {error ? (
              <Notice tone="danger" live>
                {error}
              </Notice>
            ) : null}
          </>
        ) : null}
      </Card>
    </div>
  );
}
