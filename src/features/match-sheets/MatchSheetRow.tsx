"use client";

import { useRef, useState, type DragEvent } from "react";
import { Copy, Upload } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { useConfirm } from "@/components/ui/Dialog";
import { FormMessage } from "@/components/ui/Field";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { MATCH_SHEET_ALREADY_RECEIVED, type MatchSheetToCollectDto } from "@/lib/api/matchSheets";
import { sheetDate, sheetTitle } from "./match-sheets";

interface MatchSheetRowProps {
  clubId: string;
  match: MatchSheetToCollectDto;
  onCopy: (numero: string) => void;
  onReceived: (match: MatchSheetToCollectDto) => void;
}

function Criterion({ label, value, action }: { label: string; value: string; action?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="type-meta">{label}</dt>
      <dd className="text-reflow flex items-center gap-1 text-sm text-foreground">
        {value}
        {action}
      </dd>
    </div>
  );
}

/** Un match à récupérer : de quoi le retrouver dans FBI, et la zone où déposer sa feuille. */
export function MatchSheetRow({ clubId, match, onCopy, onReceived }: MatchSheetRowProps) {
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const input = useRef<HTMLInputElement>(null);
  const title = sheetTitle(match);
  const { numero } = match;

  async function send(file: File) {
    try {
      await browserApi.matchSheets.deposit(clubId, match.matchId, file);
      return true;
    } catch (err) {
      if (!(err instanceof ApiError) || err.code !== MATCH_SHEET_ALREADY_RECEIVED) throw err;
    }
    const replace = await confirm({
      title: "Remplacer la feuille déjà reçue ?",
      description: `Le match ${title} a déjà une feuille. Si vous la remplacez, l'ancien fichier sera supprimé.`,
      confirmLabel: "Remplacer la feuille",
      destructive: true,
    });
    if (!replace) return false;
    await browserApi.matchSheets.deposit(clubId, match.matchId, file, { replace: true });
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
      if (await send(file)) {
        onReceived(match);
        return;
      }
      setError("Envoi annulé : la feuille déjà reçue est gardée.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "L'envoi a échoué, la connexion à Ball Manager est perdue. Déposez de nouveau le fichier.");
    } finally {
      setSending(false);
      // Sans cela, rechoisir le même fichier ne déclencherait aucun envoi.
      if (input.current) input.current.value = "";
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void deposit(event.dataTransfer.files);
  }

  return (
    <li
      aria-label={title}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
      className={cn("flex flex-col gap-4 px-4 py-4 transition-colors sm:px-5 lg:flex-row lg:items-center lg:justify-between", dragging && "bg-accent-soft")}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h3 className="type-card text-reflow text-foreground">{title}</h3>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] sm:justify-start">
          <Criterion label="Saison" value={match.season ?? "Inconnue"} />
          <Criterion label="Division" value={match.division ?? "Inconnue"} />
          <Criterion label="Date" value={sheetDate(match)} />
          <Criterion
            label="Rencontre"
            value={numero ?? "Sans numéro"}
            action={
              numero ? (
                <IconButton size="sm" className="-my-2" label={`Copier le numéro ${numero}`} onClick={() => onCopy(numero)}>
                  <Copy aria-hidden />
                </IconButton>
              ) : null
            }
          />
        </dl>
      </div>
      <div className="flex flex-col items-start gap-1.5 lg:w-60 lg:items-stretch">
        <Button
          loading={sending}
          icon={<Upload aria-hidden />}
          onClick={() => input.current?.click()}
          aria-label={`Déposer la feuille du match ${title}`}
          className="border-dashed"
        >
          {sending ? "Envoi en cours" : "Déposer la feuille"}
        </Button>
        <input ref={input} type="file" hidden aria-label={`Fichier de la feuille du match ${title}`} onChange={(event) => void deposit(event.target.files)} />
        {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      </div>
      {confirmDialog}
    </li>
  );
}
