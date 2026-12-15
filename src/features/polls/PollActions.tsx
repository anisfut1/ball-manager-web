"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Lock } from "lucide-react";
import type { PollDto, PollRemindDto, PollRemindResultDto } from "@/lib/api/polls";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { Toast } from "@/components/ui/Toast";
import { dateKeyOf } from "@/features/team-life/labels";
import { ReopenPollAction } from "./ReopenPollAction";
import { RemindButton } from "./RemindButton";
import type { ReminderQuota } from "./remind";

export interface PollActionsClient {
  close: (pollId: string) => Promise<PollDto>;
  reopen: (pollId: string, closesAt?: string) => Promise<PollDto>;
  remind: (pollId: string, body: PollRemindDto) => Promise<PollRemindResultDto>;
  exportCsv: (pollId: string, categories?: readonly (string | null)[]) => Promise<Blob>;
}

/** Télécharge un Blob sous le nom donné (le JWT a déjà servi à l'obtenir). */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Actions de l'en-tête : exporter (club_admin seulement), clore, relancer les sans réponse du filtre courant. */
export function PollActions({ client, pollId, open, canReopen = false, closesAt, canExport, timezone, noResponse, quota, selection }: { client: PollActionsClient; pollId: string; open: boolean; canReopen?: boolean; closesAt?: string; canExport: boolean; timezone: string; noResponse: number; quota: ReminderQuota; selection: readonly (string | null)[] }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [busy, setBusy] = useState<"export" | "close" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    if (!reopened) return;
    const timer = setTimeout(() => setReopened(false), 4000);
    return () => clearTimeout(timer);
  }, [reopened]);

  async function exportCsv() {
    setBusy("export");
    setError(null);
    try {
      const blob = await client.exportCsv(pollId, selection);
      downloadBlob(blob, `sondage-${dateKeyOf(new Date().toISOString(), timezone)}.csv`);
    } catch {
      setError("L'export a échoué. Réessayez dans un instant.");
    } finally {
      setBusy(null);
    }
  }

  async function close() {
    if (!(await confirm({ title: "Clore ce sondage ?", description: "Les licenciés ne pourront plus répondre. Les réponses reçues sont conservées.", confirmLabel: "Clore" }))) return;
    setBusy("close");
    setError(null);
    try {
      await client.close(pollId);
      router.refresh();
    } catch {
      setError("La clôture a échoué. Réessayez dans un instant.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-start gap-2">
        {canExport ? (
          <Button variant="secondary" icon={<Download />} loading={busy === "export"} onClick={exportCsv}>
            Exporter en CSV
          </Button>
        ) : null}
        {open ? (
          <Button variant="secondary" icon={<Lock />} loading={busy === "close"} onClick={close}>
            Clore
          </Button>
        ) : null}
        {canReopen && !open && closesAt ? (
          <ReopenPollAction
            pollId={pollId}
            closesAt={closesAt}
            timezone={timezone}
            reopen={client.reopen}
            onReopened={() => {
              // Recharge le détail (et invalide le cache du routeur, donc la liste) puis confirme.
              router.refresh();
              setReopened(true);
            }}
          />
        ) : null}
        {open ? <RemindButton client={client} pollId={pollId} quota={quota} timezone={timezone} count={noResponse} label={`Relancer les ${noResponse} sans réponse`} categories={selection} /> : null}
      </div>
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {confirmDialog}
      {reopened ? <Toast message="Sondage rouvert" /> : null}
    </>
  );
}
