"use client";

import { useState, type DragEvent } from "react";
import { ArrowUpRight, Copy } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, buttonClasses, IconButton } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { FormMessage } from "@/components/ui/Field";
import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";
import { FBI_SEARCH_URL, sheetDate, sheetTitle } from "./match-sheets";
import { useSheetDeposit } from "./useSheetDeposit";

interface MatchSheetRowProps {
  clubId: string;
  match: MatchSheetToCollectDto;
  onCopy: (numero: string) => void;
  onReceived: (match: MatchSheetToCollectDto) => void;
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
      className={cn("@container px-5 py-4 transition-colors", dragging && "bg-surface-sunken")}
    >
      <div className="grid gap-3 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-center @3xl:gap-8">
        <div className="text-reflow min-w-0">
          <div className="flex items-start justify-between gap-4">
            <h4 className="text-base font-semibold tracking-[-0.02em] text-foreground">{title}</h4>
            <StatusBadge tone="warning" size="sm" className="shrink-0">
              Manquante
            </StatusBadge>
          </div>
          <p className="text-sm text-muted">
            {sheetDate(match)}, {numero ? `rencontre ${numero}` : "sans numéro"}
            {numero ? (
              <IconButton className="-my-3 align-middle" label={`Copier le numéro ${numero}`} onClick={() => onCopy(numero)}>
                <Copy aria-hidden />
              </IconButton>
            ) : null}
          </p>
          <p className="text-sm text-muted">{[[match.divisionCode, match.division].filter(Boolean).join(", ") || "Division inconnue", match.season ? `saison ${match.season}` : "saison inconnue"].join(", ")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {numero ? (
            <a href={FBI_SEARCH_URL} target="_blank" rel="noopener noreferrer" onClick={() => onCopy(numero)} className={buttonClasses({ className: "flex-1 whitespace-nowrap" })} aria-label={`Copier le n° ${numero} et ouvrir FBI (nouvel onglet)`}>
              Copier le n°, ouvrir FBI
              <ArrowUpRight aria-hidden />
            </a>
          ) : null}
          <Button loading={sending} onClick={() => input.current?.click()} aria-label={`Déposer la feuille du match ${title}`} className="flex-1">
            {sending ? "Envoi en cours" : "Déposer"}
          </Button>
        </div>
      </div>
      <input ref={input} type="file" accept=".zip,application/zip" hidden aria-label={`Fichier de la feuille du match ${title}`} onChange={(event) => void deposit(event.target.files)} />
      {error ? (
        <FormMessage tone="danger" className="mt-3">
          {error}
        </FormMessage>
      ) : null}
      {confirmDialog}
    </li>
  );
}
