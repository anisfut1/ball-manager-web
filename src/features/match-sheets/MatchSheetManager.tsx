"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/Field";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import type { PreviousMatchSheetDto } from "@/lib/api/matches";
import { DocumentDownloadButton } from "@/features/matches/detail/DocumentDownloadButton";
import { useSheetDeposit } from "./useSheetDeposit";

const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" });

function PreviousSheet({ clubId, matchId, sheet, onRestored }: { clubId: string; matchId: string; sheet: PreviousMatchSheetDto; onRestored: () => void }) {
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = sheet.filename ?? "Feuille de match";

  async function restore() {
    setError(null);
    setRestoring(true);
    try {
      await browserApi.matchSheets.restore(clubId, matchId, sheet.id);
      onRestored();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "La feuille n'a pas été remise en service. Réessayez.");
    } finally {
      setRestoring(false);
    }
  }

  return (
    <li aria-label={name} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-md)] border border-border bg-surface px-3 py-2">
      <div className="text-reflow min-w-0 flex-1 basis-48">
        <p className="text-sm font-medium text-foreground">{name}</p>
        <p className="type-meta">
          Remplacée le {day(sheet.replacedAt)}, supprimée le {day(sheet.deletedAt)}
        </p>
        {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      </div>
      <DocumentDownloadButton clubId={clubId} matchId={matchId} documentId={sheet.id} name={name} />
      <Button size="sm" icon={<RotateCcw aria-hidden />} loading={restoring} onClick={() => void restore()} aria-label={`Reprendre cette feuille : ${name}`}>
        Reprendre cette feuille
      </Button>
    </li>
  );
}

/** Fiche du match, admin du club : déposer une autre feuille, et retrouver celles remplacées depuis moins de 30 jours. */
export function MatchSheetManager({ clubId, matchId, title, hasSheet, previousSheets }: { clubId: string; matchId: string; title: string; hasSheet: boolean; previousSheets: readonly PreviousMatchSheetDto[] }) {
  const router = useRouter();
  const { deposit, sending, error, input, confirmDialog } = useSheetDeposit({ clubId, matchId, title, onReceived: () => router.refresh() });

  return (
    <div className="mt-6 flex flex-col gap-6">
      <div className="flex flex-col items-start gap-1.5">
        <Button loading={sending} icon={<Upload aria-hidden />} onClick={() => input.current?.click()}>
          {sending ? "Envoi en cours" : hasSheet ? "Déposer une autre feuille" : "Déposer la feuille"}
        </Button>
        <input ref={input} type="file" accept=".zip,application/zip" hidden aria-label="Fichier de la feuille" onChange={(event) => void deposit(event.target.files)} />
        {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
        {confirmDialog}
      </div>
      {previousSheets.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p className="type-eyebrow">Anciennes feuilles</p>
          <ul aria-label="Anciennes feuilles" className="flex flex-col gap-2">
            {previousSheets.map((sheet) => (
              <PreviousSheet key={sheet.id} clubId={clubId} matchId={matchId} sheet={sheet} onRestored={() => router.refresh()} />
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
