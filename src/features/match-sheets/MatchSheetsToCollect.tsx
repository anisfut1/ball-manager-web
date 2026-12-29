"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink, ShieldCheck } from "lucide-react";
import { ButtonLink, buttonClasses } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";
import { MatchSheetRow } from "./MatchSheetRow";
import { BulkSheetDeposit } from "./BulkSheetDeposit";
import { FBI_SEARCH_URL, groupByWeek, sheetDate, sheetTitle } from "./match-sheets";

const TOAST_MS = 3000;

interface Message {
  text: string;
  tone: "success" | "danger";
}

/** Matchs joués sans feuille e-Marque : la personne va chercher chaque feuille dans FBI, puis la dépose ici. */
export function MatchSheetsToCollect({ clubId, clubSlug, matches }: { clubId: string; clubSlug: string; matches: readonly MatchSheetToCollectDto[] }) {
  const router = useRouter();
  const [received, setReceived] = useState<readonly MatchSheetToCollectDto[]>([]);
  const [message, setMessage] = useState<Message | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const receivedIds = new Set(received.map((match) => match.matchId));
  const missing = matches.filter((match) => !receivedIds.has(match.matchId));

  useEffect(() => {
    // Un fichier lâché à côté d'une ligne ouvrirait le fichier à la place de la page.
    const block = (event: Event) => event.preventDefault();
    window.addEventListener("dragover", block);
    window.addEventListener("drop", block);
    return () => {
      window.removeEventListener("dragover", block);
      window.removeEventListener("drop", block);
      clearTimeout(timer.current);
    };
  }, []);

  function show(next: Message) {
    clearTimeout(timer.current);
    setMessage(next);
    timer.current = setTimeout(() => setMessage(null), TOAST_MS);
  }

  async function copy(numero: string) {
    try {
      await navigator.clipboard.writeText(numero);
      show({ text: `Numéro ${numero} copié`, tone: "success" });
    } catch {
      show({ text: `Copie impossible. Recopiez le numéro ${numero} à la main.`, tone: "danger" });
    }
  }

  function markReceived(match: MatchSheetToCollectDto) {
    setReceived((current) => [match, ...current]);
    show({ text: `Feuille reçue : ${sheetTitle(match)}`, tone: "success" });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Reste affiché liste vide : le bilan du dernier dépôt doit rester lisible. */}
      {matches.length > 0 || received.length > 0 ? <BulkSheetDeposit clubId={clubId} missing={missing} onReceived={(match) => setReceived((current) => [match, ...current])} onDone={() => router.refresh()} /> : null}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="type-section flex items-center gap-2 text-foreground">
            À récupérer
            <span className="type-numeric text-sm text-muted">{missing.length}</span>
          </h2>
          <a href={FBI_SEARCH_URL} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "primary" })}>
            <ExternalLink aria-hidden />
            Ouvrir FBI
            <span className="sr-only">(nouvel onglet)</span>
          </a>
        </div>
        {missing.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title="Aucune feuille à récupérer" description="Un match apparaît ici dès que la FFBB l'indique comme joué" />
        ) : (
          groupByWeek(missing).map((week) => (
            <section key={week.key} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-sm font-medium text-foreground">{week.label}</h3>
                {week.from ? (
                  <p className="type-meta">
                    Dates dans FBI : {week.from} au {week.to}
                  </p>
                ) : null}
              </div>
              <ul aria-label={`Feuilles à récupérer, ${week.label}`} className="surface-card divide-y divide-border overflow-hidden">
                {week.matches.map((match) => (
                  <MatchSheetRow key={match.matchId} clubId={clubId} match={match} onCopy={(numero) => void copy(numero)} onReceived={markReceived} />
                ))}
              </ul>
            </section>
          ))
        )}
      </section>

      {received.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="type-section flex items-center gap-2 text-foreground">
            <CheckCircle2 aria-hidden className="size-4 text-success" />
            Reçues à l&apos;instant
            <span className="type-numeric text-sm text-muted">{received.length}</span>
          </h2>
          <ul aria-label="Feuilles reçues" className="surface-card divide-y divide-border overflow-hidden">
            {received.map((match) => (
              <li key={match.matchId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="text-reflow min-w-0 flex-1 basis-56">
                  <p className="text-sm font-medium text-foreground">{sheetTitle(match)}</p>
                  <p className="type-meta">{sheetDate(match)}</p>
                </div>
                <StatusBadge tone="success">Feuille reçue</StatusBadge>
                <ButtonLink href={`/c/${clubSlug}/matchs/${match.matchId}?tab=emarque`} size="sm" aria-label={`Ouvrir le match ${sheetTitle(match)}`}>
                  Ouvrir le match
                </ButtonLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {message ? <Toast message={message.text} tone={message.tone} /> : null}
    </div>
  );
}
