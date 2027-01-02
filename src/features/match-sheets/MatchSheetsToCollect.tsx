"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Copy, ShieldCheck } from "lucide-react";
import { ButtonLink, buttonClasses, IconButton } from "@/components/ui/Button";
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

  async function copy(value: string, label: "Numéro" | "Date") {
    try {
      await navigator.clipboard.writeText(value);
      show({ text: `${label} ${value} ${label === "Date" ? "copiée" : "copié"}`, tone: "success" });
    } catch {
      show({ text: `Copie impossible. Recopiez ${value} à la main.`, tone: "danger" });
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
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <p className="text-reflow min-w-0 flex-1 basis-72 text-[15px] text-muted">Dans FBI, collez un numéro pour un seul match, ou les deux dates pour toute une semaine.</p>
          <a href={FBI_SEARCH_URL} target="_blank" rel="noopener noreferrer" className={buttonClasses()}>
            Ouvrir FBI
            <ArrowUpRight aria-hidden />
            <span className="sr-only">(nouvel onglet)</span>
          </a>
        </div>
        {missing.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title="Aucune feuille à récupérer" description="Un match de championnat ou de coupe apparaît ici dès que la FFBB l'indique comme joué" />
        ) : (
          groupByWeek(missing).map((week) => (
            <section key={week.key} className="flex flex-col gap-2.5 pt-2">
              <div className="flex flex-col gap-0.5 px-1">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="type-section text-foreground">{week.label}</h3>
                  <span className="type-numeric text-sm text-muted">{week.matches.length}</span>
                </div>
                {week.from ? (
                  <div className="type-meta flex flex-wrap items-center gap-x-3">
                    <span>Dates dans FBI</span>
                    {[week.from, week.to].map((date, index) =>
                      date ? (
                        <span key={index} className="flex items-center gap-1">
                          {index === 0 ? "du" : "au"} {date}
                          <IconButton className="-my-2" label={`Copier la date de ${index === 0 ? "début" : "fin"}, ${date}`} onClick={() => void copy(date, "Date")}>
                            <Copy aria-hidden />
                          </IconButton>
                        </span>
                      ) : null,
                    )}
                  </div>
                ) : null}
              </div>
              <ul aria-label={`Feuilles à récupérer, ${week.label}`} className="surface-card divide-y divide-border overflow-hidden">
                {week.matches.map((match) => (
                  <MatchSheetRow key={match.matchId} clubId={clubId} match={match} onCopy={(numero) => void copy(numero, "Numéro")} onReceived={markReceived} />
                ))}
              </ul>
            </section>
          ))
        )}
      </section>

      {received.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="type-section flex items-baseline justify-between gap-4 px-1 text-foreground">
            Reçues à l&apos;instant
            <span className="type-numeric text-sm text-muted">{received.length}</span>
          </h2>
          <ul aria-label="Feuilles reçues" className="surface-card divide-y divide-border overflow-hidden">
            {received.map((match) => (
              <li key={match.matchId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="text-reflow min-w-0 flex-1 basis-56">
                  <p className="text-base font-semibold text-foreground">{sheetTitle(match)}</p>
                  <p className="type-meta">{sheetDate(match)}</p>
                </div>
                <StatusBadge tone="success">Feuille reçue</StatusBadge>
                <ButtonLink href={`/c/${clubSlug}/matchs/${match.matchId}?tab=emarque`} aria-label={`Ouvrir le match ${sheetTitle(match)}`}>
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
