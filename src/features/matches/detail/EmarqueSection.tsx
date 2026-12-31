import { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { FileText } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { RetryButton } from "@/components/ui/RetryButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import type { MatchDetailsDto, MatchDocumentsDto } from "@/lib/api/matches";
import { EmarquePanel } from "./Panels";
import { QuietCard } from "./QuietCard";

interface EmarqueProps {
  match: MatchDetailsDto;
  mode: "club" | "public";
  isAdmin: boolean;
  clubId: string;
  load: () => Promise<MatchDocumentsDto>;
}

const WAITING: ReadonlySet<string> = new Set(["none", "not_applicable", "pending", "waiting_for_emarque"]);

/** Feuille e-Marque en bas d'Infos. Ses documents se chargent à part : ni attente ni panne pour le reste de la fiche. */
export function EmarqueSection(props: EmarqueProps) {
  // Match à venir, rien reçu : aucune requête, une ligne le dit. Annulé, forfait ou reporté : rien n'est promis.
  if (WAITING.has(props.match.emarque.status) && props.match.status === "scheduled") {
    return <QuietCard icon={<FileText />} title="Feuille e-Marque pas encore disponible" description="Récupérée automatiquement une fois le match terminé" />;
  }
  return (
    <Suspense
      fallback={
        <Card aria-hidden>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-4 h-4 w-3/5" />
        </Card>
      }
    >
      <Documents {...props} />
    </Suspense>
  );
}

/** `null` : panne. Session expirée : la redirection vers la connexion, elle, doit passer. */
export async function loadSheets(load: EmarqueProps["load"]): Promise<MatchDocumentsDto | null> {
  try {
    return await load();
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

async function Documents({ load, ...props }: EmarqueProps) {
  const sheets = await loadSheets(load);
  if (!sheets) return <ErrorState title="Feuille e-Marque indisponible" description="Le reste de la fiche est à jour" action={<RetryButton />} />;
  return <EmarquePanel {...props} documents={sheets.documents} previousSheets={sheets.previousSheets} />;
}
