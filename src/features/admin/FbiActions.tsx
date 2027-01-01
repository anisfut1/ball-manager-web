"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
  // La demande est bien partie : ne pas savoir où en est la file n'est pas un échec.
  return queueState(clubId).catch(() => info("Comparaison demandée à l'ordinateur du club."));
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
  if (examined === 0) return success("Aucune feuille à lire pour l'instant.");
  const parts = [`${examined} feuille${examined > 1 ? "s" : ""} lue${examined > 1 ? "s" : ""}`, `${imported} importée${imported > 1 ? "s" : ""}`];
  if (errors > 0) parts.push(`${errors} en échec`);
  return errors > 0 ? failure(`${parts.join(", ")}.`) : success(`${parts.join(", ")}.`);
}

interface FbiActionItem {
  title: string;
  description: string;
  label: string;
  /** Page où le résultat se lit, sous la section Suivi. */
  result?: { segment: string; label: string };
  run: (clubId: string) => Promise<ActionStatusValue>;
}

const ACTIONS: readonly FbiActionItem[] = [
  { title: "Feuilles téléchargées", description: "Lit tout de suite celles déjà reçues. Elles sont aussi cherchées automatiquement après chaque match joué, pendant 7 jours.", label: "Lire", result: { segment: "feuilles?vue=toutes", label: "Voir les feuilles" }, run: readDocuments },
  { title: "Calendrier", description: "Dates, horaires et salles : en cas d'écart, FBI fait foi. Comparé seul une fois par jour.", label: "Comparer", result: { segment: "issues", label: "Voir les anomalies" }, run: compareSchedule },
  {
    title: "Dérogations",
    description: "Leur état officiel, vérifié seul une fois par jour. Pour une seule demande, ouvrez son match.",
    label: "Vérifier",
    result: { segment: "derogations", label: "Voir les dérogations" },
    run: async (clubId) => success(derogationsCheckSummary(await browserApi.integrations.checkAllDerogations(clubId))),
  },
  { title: "Demandes en attente", description: "Ce que l'ordinateur du club a encore à faire", label: "Voir", run: queueState },
  {
    title: "Connexion",
    description: "Vérifie que l'ordinateur du club entre bien dans FBI",
    label: "Tester",
    run: async (clubId) => {
      const result = await browserApi.integrations.testFbi(clubId);
      return result.success ? success(result.message) : failure(result.message);
    },
  },
];

/** Actions FBI à la demande. Une demande mise en attente est une information, pas une erreur. `sheetsOff` : lecture automatique des feuilles désactivée. */
export function FbiActions({ clubId, adminHref, sheetsOff = false }: { clubId: string; adminHref: string; sheetsOff?: boolean }) {
  return (
    <ul className="surface-card divide-y divide-border px-5 sm:px-6">
      {ACTIONS.map((action) => (
        <FbiAction key={action.title} clubId={clubId} adminHref={adminHref} {...action} description={sheetsOff && action.run === readDocuments ? "Lit tout de suite celles déjà reçues. La recherche automatique est désactivée : pour changer ce réglage, contactez l'équipe Ball Manager." : action.description} />
      ))}
    </ul>
  );
}

function FbiAction({ clubId, adminHref, title, description, label, result, run }: FbiActionItem & { clubId: string; adminHref: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<ActionStatusValue | null>(null);

  function handleClick() {
    setStatus({ kind: "pending", text: "En cours…" });
    startTransition(async () => {
      try {
        setStatus(await run(clubId));
      } catch (error) {
        if (isQueuedForClubComputer(error)) setStatus(info(error.message));
        else setStatus(failure(error instanceof ApiError ? error.message : "Pas de réponse pour l'instant. Réessayez dans un moment."));
      }
      router.refresh();
    });
  }

  return (
    <li className="flex items-center justify-between gap-4 py-4">
      <div className="text-reflow flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="text-base font-semibold tracking-[-0.02em] text-foreground">{title}</h3>
        <p className="text-sm text-muted">{description}</p>
        {result ? (
          <Link href={`${adminHref}/${result.segment}`} className="focus-ring inline-flex min-h-8 w-fit items-center rounded-full text-sm font-medium text-foreground underline underline-offset-4">
            {result.label}
          </Link>
        ) : null}
        <ActionStatus status={status} />
      </div>
      <Button loading={isPending} onClick={handleClick} aria-label={`${label}, ${title}`}>
        {label}
      </Button>
    </li>
  );
}
