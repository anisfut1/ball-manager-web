"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Lock, RotateCcw, Trash2 } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { Toast } from "@/components/ui/Toast";
import { dateKeyOf } from "@/features/team-life/labels";
import type { PollDto } from "@/lib/api/polls";
import { useToast } from "@/lib/ui/use-toast";
import { POLL_ROW, PollRowText } from "./detail-blocks";
import type { PollMeta } from "./PollDetail";
import { ReopenPollAction } from "./ReopenPollAction";

export interface PollActionsClient {
  close: (pollId: string) => Promise<PollDto>;
  reopen: (pollId: string, closesAt?: string) => Promise<PollDto>;
  remove: (pollId: string) => Promise<void>;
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

/** Exporter (administrateur seulement, avec le filtre courant), clore, rouvrir, supprimer. */
export function PollActions({ client, clubSlug, poll, closesAt, open, answered, canExport, timezone, selection }: { client: PollActionsClient; clubSlug: string; poll: PollMeta; closesAt: string; open: boolean; /** Du sondage entier, même quand l'écran est filtré : tout est supprimé. */ answered: number; canExport: boolean; timezone: string; selection: readonly (string | null)[] }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [busy, setBusy] = useState<"export" | "close" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useToast();

  async function run(action: "export" | "close" | "delete", work: () => Promise<void>, failure: string) {
    setBusy(action);
    setError(null);
    try {
      await work();
    } catch {
      setError(failure);
      setBusy(null);
      return;
    }
    // Supprimé : on quitte la page, le bouton ne doit plus servir.
    if (action !== "delete") setBusy(null);
  }

  const exportCsv = () =>
    run(
      "export",
      async () => downloadBlob(await client.exportCsv(poll.id, selection), `sondage-${dateKeyOf(new Date().toISOString(), timezone)}.csv`),
      "Le fichier n'a pas pu être préparé. Réessayez dans un instant.",
    );

  async function close() {
    if (!(await confirm({ title: `Clore « ${poll.heading} » ?`, description: "Plus personne ne pourra répondre. Les réponses reçues sont gardées.", confirmLabel: "Clore le sondage" }))) return;
    await run(
      "close",
      async () => {
        await client.close(poll.id);
        setToast("Sondage clos");
      },
      "Le sondage n'a pas pu être clos. Réessayez dans un instant.",
    );
    // Déjà clos par quelqu'un d'autre ou non : l'API fait foi.
    router.refresh();
  }

  async function remove() {
    const description = `${answered > 1 ? `Ses ${answered} réponses` : answered === 1 ? "Sa réponse" : "Le sondage"} et ses relances seront effacés, pour tout le monde. C'est définitif.`;
    if (!(await confirm({ title: `Supprimer « ${poll.heading} » ?`, description, confirmLabel: "Supprimer le sondage", destructive: true }))) return;
    await run(
      "delete",
      async () => {
        await client.remove(poll.id);
        router.push(`/c/${clubSlug}/sondages?deleted=1`);
        router.refresh();
      },
      "Le sondage n'a pas pu être supprimé. Réessayez dans un instant.",
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="surface-card divide-y divide-border px-5 [&_button>svg]:size-[21px]">
        {canExport ? (
          <button type="button" disabled={busy !== null} aria-busy={busy === "export"} onClick={() => void exportCsv()} className={cn(POLL_ROW, "text-foreground disabled:opacity-50")}>
            <Download aria-hidden />
            <PollRowText title={busy === "export" ? "Préparation…" : "Exporter les réponses"} detail={selection.length ? "Fichier CSV, catégories affichées seulement" : "Fichier CSV, pour un tableur"} />
          </button>
        ) : null}
        {open ? (
          <button type="button" disabled={busy !== null} aria-busy={busy === "close"} onClick={() => void close()} className={cn(POLL_ROW, "text-foreground disabled:opacity-50")}>
            <Lock aria-hidden />
            <PollRowText title={busy === "close" ? "Clôture…" : "Clore le sondage"} detail="Plus personne ne pourra répondre" />
          </button>
        ) : null}
        {poll.canReopen && !open ? (
          <ReopenPollAction
            pollId={poll.id}
            closesAt={closesAt}
            timezone={timezone}
            reopen={client.reopen}
            trigger={(show) => (
              <button type="button" disabled={busy !== null} onClick={show} className={cn(POLL_ROW, "text-foreground disabled:opacity-50")}>
                <RotateCcw aria-hidden />
                <PollRowText title="Rouvrir le sondage" detail="Pour recevoir d'autres réponses" />
              </button>
            )}
            onReopened={() => {
              // Recharge le détail (et invalide le cache du routeur, donc la liste) puis confirme.
              router.refresh();
              setToast("Sondage rouvert");
            }}
          />
        ) : null}
        <button type="button" disabled={busy !== null} aria-busy={busy === "delete"} onClick={() => void remove()} className={cn(POLL_ROW, "text-danger disabled:opacity-50")}>
          <Trash2 aria-hidden />
          <PollRowText title={busy === "delete" ? "Suppression…" : "Supprimer le sondage"} />
        </button>
      </div>
      {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      {confirmDialog}
      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}
