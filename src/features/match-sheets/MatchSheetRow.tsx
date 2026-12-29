"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import { Copy, Search, Upload } from "lucide-react";
import { Button, buttonClasses, IconButton } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { FormMessage } from "@/components/ui/Field";
import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";
import { fbiMatchSearchUrl, sheetDate, sheetTitle } from "./match-sheets";
import { useSheetDeposit } from "./useSheetDeposit";

interface MatchSheetRowProps {
  clubId: string;
  match: MatchSheetToCollectDto;
  onCopy: (numero: string) => void;
  onReceived: (match: MatchSheetToCollectDto) => void;
}

function Criterion({ label, value, action }: { label: string; value: string; action?: ReactNode }) {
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
  const [dragging, setDragging] = useState(false);
  const title = sheetTitle(match);
  const { deposit, sending, error, input, confirmDialog } = useSheetDeposit({ clubId, matchId: match.matchId, title, onReceived: () => onReceived(match) });
  const { numero } = match;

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
        {numero ? (
          // Le numéro est aussi copié : il reste à le coller si FBI ne reprend pas l'adresse.
          <a href={fbiMatchSearchUrl(match)} target="_blank" rel="noopener noreferrer" onClick={() => onCopy(numero)} className={buttonClasses()} aria-label={`Chercher dans FBI le match ${title} (nouvel onglet)`}>
            <Search aria-hidden />
            Chercher dans FBI
          </a>
        ) : null}
        <Button
          loading={sending}
          icon={<Upload aria-hidden />}
          onClick={() => input.current?.click()}
          aria-label={`Déposer la feuille du match ${title}`}
          className="border-dashed"
        >
          {sending ? "Envoi en cours" : "Déposer la feuille"}
        </Button>
        <input ref={input} type="file" accept=".zip,application/zip" hidden aria-label={`Fichier de la feuille du match ${title}`} onChange={(event) => void deposit(event.target.files)} />
        {error ? <FormMessage tone="danger">{error}</FormMessage> : null}
      </div>
      {confirmDialog}
    </li>
  );
}
