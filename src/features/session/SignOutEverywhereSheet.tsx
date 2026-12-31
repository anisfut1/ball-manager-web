"use client";

import { useState } from "react";
import Link from "next/link";
import { MonitorSmartphone } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Sheet } from "@/components/ui/Sheet";
import { closeEverySession } from "@/lib/api/accounts";
import { getBrowserAccessToken } from "@/lib/api/auth.browser";
import { ApiError } from "@/lib/api/errors";
import { leaveClubSpace } from "./sign-out";

/** Session finie ICI : cela ne dit rien des autres appareils, donc jamais présenté comme réussi. */
const EXPIRED = "Votre session est fermée sur cet appareil. Reconnectez-vous, puis recommencez : vos autres appareils sont peut-être encore connectés.";

/** Espace club : confirmation de « Se déconnecter partout » (téléphone perdu). Rien n'est fermé ici tant que l'API n'a pas confirmé. */
export function SignOutEverywhereSheet({ open, onClose, clubSlugs }: { open: boolean; onClose: () => void; clubSlugs: readonly string[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function fail(message: string) {
    setError(message);
    setBusy(false);
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const accessToken = await getBrowserAccessToken();
      if (!accessToken) return fail(EXPIRED);
      await closeEverySession(accessToken);
    } catch (cause) {
      if (cause instanceof ApiError && cause.isUnauthorized) return fail(EXPIRED);
      return fail(cause instanceof ApiError && cause.status === 429 ? "Trop de demandes d'affilée. Réessayez plus tard." : "La déconnexion n'a pas abouti : vos appareils sont peut-être encore connectés. Réessayez.");
    }
    await leaveClubSpace(clubSlugs);
  }

  return (
    <Sheet open={open} onClose={onClose} title="Se déconnecter partout ?" side="bottom">
      <div className="flex flex-col gap-4">
        <p className="text-[15px] text-muted">Ordinateurs, téléphones et application : votre compte est déconnecté de tous, y compris de cet appareil. Les notifications s&apos;arrêtent jusqu&apos;à votre prochaine connexion.</p>
        <p className="text-[15px] text-muted">
          Appareil volé ? Changez aussi{" "}
          <Link href="/mot-de-passe-oublie" className="underline underline-offset-4 hover:text-foreground">
            votre mot de passe
          </Link>
          .
        </p>
        {error ? (
          <Notice tone="danger" live>
            {error}
          </Notice>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" icon={<MonitorSmartphone />} loading={busy} onClick={() => void confirm()}>
            Déconnecter tous les appareils
          </Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Annuler
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
