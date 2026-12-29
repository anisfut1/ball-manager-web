"use client";

import { useRef, useState, type DragEvent } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { MATCH_SHEET_ALREADY_RECEIVED, type MatchSheetToCollectDto } from "@/lib/api/matchSheets";
import { findMatchForFile } from "./match-sheets";

interface Report {
  received: number;
  /** Fichiers sans match en attente : déjà reçus, ou non reconnus. */
  skipped: string[];
  failed: { filename: string; reason: string }[];
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

/**
 * Plusieurs ZIP d'un coup : chacun part vers son match d'après son nom. Un
 * fichier déjà reçu ou non reconnu n'est jamais envoyé, et rien n'est remplacé.
 */
export function BulkSheetDeposit({ clubId, missing, onReceived, onDone }: { clubId: string; missing: readonly MatchSheetToCollectDto[]; onReceived: (match: MatchSheetToCollectDto) => void; onDone: () => void }) {
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function deposit(list: FileList | null) {
    const files = [...(list ?? [])];
    if (input.current) input.current.value = "";
    if (files.length === 0 || progress) return;
    setReport(null);
    const result: Report = { received: 0, skipped: [], failed: [] };
    let waiting = [...missing];
    for (const [index, file] of files.entries()) {
      setProgress({ done: index + 1, total: files.length });
      const match = findMatchForFile(file.name, waiting);
      if (!match) {
        result.skipped.push(file.name);
        continue;
      }
      try {
        await browserApi.matchSheets.deposit(clubId, match.matchId, file);
        waiting = waiting.filter((other) => other !== match);
        result.received += 1;
        onReceived(match);
      } catch (err) {
        if (err instanceof ApiError && err.code === MATCH_SHEET_ALREADY_RECEIVED) result.skipped.push(file.name);
        else result.failed.push({ filename: file.name, reason: err instanceof ApiError ? err.message : "Connexion à Ball Manager perdue. Déposez de nouveau ce fichier." });
      }
    }
    setProgress(null);
    setReport(result);
    onDone();
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    // La liste du navigateur se vide à la fin de l'événement : `deposit` la copie aussitôt.
    void deposit(event.dataTransfer.files);
  }

  return (
    <section
      aria-label="Déposer plusieurs feuilles"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
      className={cn("surface-card flex flex-col gap-4 border-dashed px-4 py-5 transition-colors sm:px-5", dragging && "bg-accent-soft")}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="type-card text-foreground">Déposez tous vos ZIP ici</h2>
          <p className="type-meta">Chaque feuille va seule sur son match. Celles déjà reçues sont ignorées.</p>
        </div>
        <Button variant="primary" loading={progress !== null} icon={<Upload aria-hidden />} onClick={() => input.current?.click()}>
          {progress ? `Fichier ${progress.done} sur ${progress.total}` : "Choisir les fichiers"}
        </Button>
        <input ref={input} type="file" accept=".zip,application/zip" multiple hidden aria-label="Fichiers des feuilles" onChange={(event) => void deposit(event.target.files)} />
      </div>
      {report ? (
        <div role="status" className="text-reflow flex flex-col gap-2 text-sm text-foreground">
          <p className="font-medium">{report.received === 0 ? "Aucune nouvelle feuille" : plural(report.received, "feuille reçue", "feuilles reçues")}</p>
          {report.failed.length > 0 ? (
            <ul aria-label="Envois échoués" className="flex flex-col gap-1 text-danger">
              {report.failed.map(({ filename, reason }, index) => (
                <li key={index}>
                  {filename} : {reason}
                </li>
              ))}
            </ul>
          ) : null}
          {report.skipped.length > 0 ? (
            <details>
              <summary className="cursor-pointer text-muted">{plural(report.skipped.length, "fichier ignoré, déjà reçu ou sans match reconnu", "fichiers ignorés, déjà reçus ou sans match reconnu")}</summary>
              <ul aria-label="Fichiers ignorés" className="type-meta mt-2 flex flex-col gap-1">
                {report.skipped.map((filename, index) => (
                  <li key={index}>{filename}</li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
