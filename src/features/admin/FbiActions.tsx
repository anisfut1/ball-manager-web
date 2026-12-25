"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarSearch, Download, PlugZap, ScanText } from "lucide-react";
import { ActionStatus, type ActionStatusValue } from "@/components/ui/ActionStatus";
import { Button } from "@/components/ui/Button";
import { browserApi } from "@/lib/api/browserClient";
import { ApiError } from "@/lib/api/client";
import { isQueuedForClubComputer } from "@/lib/api/integrations";
import { derogationsCheckSummary } from "./derogations-check";

const info = (text: string): ActionStatusValue => ({ kind: "info", text });
const success = (text: string): ActionStatusValue => ({ kind: "success", text });
const failure = (text: string): ActionStatusValue => ({ kind: "error", text });

/** Où en est la file FBI : c'est l'ordinateur du club qui la vide, jamais ce clic. */
async function queueState(clubId: string): Promise<ActionStatusValue> {
  const { pending, clubComputerActive } = await browserApi.integrations.processFbiJobs(clubId);
  if (pending === 0) return success("Rien en attente pour l'instant.");
  const waiting = `${pending} demande${pending > 1 ? "s" : ""}`;
  return info(
    clubComputerActive
      ? `L'ordinateur du club s'en charge : ${waiting} en attente, en général sous 15 minutes.`
      : `${waiting} en attente de l'ordinateur du club, qui ne répond pas pour l'instant.`,
  );
}

async function compareSchedule(clubId: string): Promise<ActionStatusValue> {
  try {
    await browserApi.integrations.triggerFbiScheduleReconciliation(clubId);
  } catch (error) {
    // Déjà demandé : même réponse, on dit où en est la file.
    if (!(error instanceof ApiError && error.code === "RECONCILE_SCHEDULE_ALREADY_QUEUED")) throw error;
  }
  return queueState(clubId);
}

/** Lots de 10 documents : un clic lit toute la file, avec un garde-fou contre une boucle sans fin. */
const MAX_ROUNDS = 100;

async function readDocuments(clubId: string): Promise<ActionStatusValue> {
  let examined = 0;
  let imported = 0;
  let errors = 0;
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const result = await browserApi.integrations.parseFbiDocuments(clubId);
    if (result.candidatesExamined === 0) break;
    examined += result.candidatesExamined;
    imported += result.imported;
    errors += result.errors;
  }
  if (examined === 0) return success("Aucun document à lire pour l'instant.");
  const parts = [`${examined} document${examined > 1 ? "s" : ""} lu${examined > 1 ? "s" : ""}`, `${imported} importé${imported > 1 ? "s" : ""}`];
  if (errors > 0) parts.push(`${errors} en échec`);
  return errors > 0 ? failure(`${parts.join(", ")}.`) : success(`${parts.join(", ")}.`);
}

const ACTIONS: { title: string; description: string; label: string; icon: ReactNode; run: (clubId: string) => Promise<ActionStatusValue> }[] = [
  {
    title: "Tester la connexion",
    description: "Vérifie la connexion ouverte sur l'ordinateur du club",
    label: "Tester",
    icon: <PlugZap />,
    run: async (clubId) => {
      const result = await browserApi.integrations.testFbi(clubId);
      return result.success ? success(result.message) : failure(result.message);
    },
  },
  { title: "Lancer les opérations FBI en attente", description: "Feuilles e-Marque, dérogations et calendrier en file", label: "Lancer", icon: <Download />, run: queueState },
  { title: "Lire les documents téléchargés", description: "Composition, statistiques et officiels. Fait tout de suite, sans l'ordinateur du club", label: "Lire", icon: <ScanText />, run: readDocuments },
  { title: "Comparer le calendrier maintenant", description: "Dates, horaires et salles : en cas d'écart, FBI fait foi. Les écarts apparaissent dans Anomalies", label: "Comparer", icon: <CalendarSearch />, run: compareSchedule },
  {
    title: "Vérifier toutes les dérogations maintenant",
    description: "Le résultat apparaît dans Dérogations FBI. Pour une seule demande, ouvrez son match puis « Vérifier sur FBI »",
    label: "Vérifier",
    icon: <CalendarClock />,
    run: async (clubId) => success(derogationsCheckSummary(await browserApi.integrations.checkAllDerogations(clubId))),
  },
];

/** Actions FBI à la demande. Une demande mise en attente est une information, pas une erreur. */
export function FbiActions({ clubId }: { clubId: string }) {
  return (
    <ul className="divide-y divide-border">
      {ACTIONS.map((action) => (
        <FbiAction key={action.title} clubId={clubId} {...action} />
      ))}
    </ul>
  );
}

function FbiAction({ clubId, title, description, label, icon, run }: (typeof ACTIONS)[number] & { clubId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<ActionStatusValue | null>(null);

  function handleClick() {
    startTransition(async () => {
      setStatus({ kind: "pending", text: "En cours…" });
      try {
        setStatus(await run(clubId));
      } catch (error) {
        if (isQueuedForClubComputer(error)) setStatus(info(error.message));
        else setStatus(failure(error instanceof ApiError ? error.message : "Action impossible. Réessayez."));
      }
      router.refresh();
    });
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="type-meta">{description}</p>
        <ActionStatus status={status} />
      </div>
      <Button variant="secondary" size="sm" icon={icon} loading={isPending} onClick={handleClick} aria-label={title}>
        {label}
      </Button>
    </li>
  );
}
