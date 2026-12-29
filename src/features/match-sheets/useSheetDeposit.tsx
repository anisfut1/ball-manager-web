"use client";

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { useConfirm } from "@/components/ui/Dialog";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { MATCH_SHEET_ALREADY_RECEIVED } from "@/lib/api/matchSheets";

interface SheetDeposit {
  deposit: (files: FileList | null) => Promise<void>;
  sending: boolean;
  error: string | null;
  /** Sélecteur de fichier : vidé après chaque envoi, pour pouvoir renvoyer le même fichier. */
  input: RefObject<HTMLInputElement | null>;
  confirmDialog: ReactNode;
}

/** Envoi d'une feuille pour un match, avec confirmation si une autre est déjà active (US-04). */
export function useSheetDeposit({ clubId, matchId, title, onReceived }: { clubId: string; matchId: string; title: string; onReceived: () => void }): SheetDeposit {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const input = useRef<HTMLInputElement>(null);

  async function send(file: File) {
    try {
      await browserApi.matchSheets.deposit(clubId, matchId, file);
      return true;
    } catch (err) {
      if (!(err instanceof ApiError) || err.code !== MATCH_SHEET_ALREADY_RECEIVED) throw err;
    }
    const replace = await confirm({
      title: "Remplacer la feuille déjà reçue ?",
      description: `Le match ${title} a déjà une feuille. Si vous la remplacez, elle est gardée 30 jours dans les anciennes feuilles du match.`,
      confirmLabel: "Remplacer la feuille",
    });
    if (!replace) return false;
    await browserApi.matchSheets.deposit(clubId, matchId, file, { replace: true });
    return true;
  }

  async function deposit(files: FileList | null) {
    const file = files?.[0];
    if (!file || sending) return;
    if (files.length > 1) {
      setError("Déposez une seule feuille par match.");
      return;
    }
    setError(null);
    setSending(true);
    try {
      if (await send(file)) onReceived();
      else setError("Envoi annulé : la feuille déjà reçue est gardée.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "L'envoi a échoué, la connexion à Ball Manager est perdue. Déposez de nouveau le fichier.");
    } finally {
      setSending(false);
      if (input.current) input.current.value = "";
    }
  }

  return { deposit, sending, error, input, confirmDialog };
}
