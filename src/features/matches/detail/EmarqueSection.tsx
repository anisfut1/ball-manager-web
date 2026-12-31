import { Suspense } from "react";
import { FileText } from "lucide-react";
import { Card } from "@/components/ui/Card";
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
  // Match à venir, rien reçu : aucune requête, une ligne le dit. L'admin garde le bloc entier après le match.
  if (WAITING.has(props.match.emarque.status) && props.match.status !== "played") {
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

async function Documents({ load, ...props }: EmarqueProps) {
  const sheets = await load().catch(() => null);
  if (!sheets) return <ErrorState title="Feuille e-Marque indisponible" description="Le reste de la fiche est à jour. Recharge la page dans un instant" />;
  return <EmarquePanel {...props} documents={sheets.documents} previousSheets={sheets.previousSheets} />;
}
