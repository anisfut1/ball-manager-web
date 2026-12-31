import { StatusBadge } from "@/components/ui/Badge";
import { displayName } from "@/lib/ui/display-name";
import type { DerogationMatchRefDto, DerogationRequestStatus } from "@/lib/api/derogationRequests";
import { formatShortDateTime, requestTitle, statusMeta, teamLabel } from "./labels";

export function RequestStatusBadge({ status, manager = false, size = "md" }: { status: DerogationRequestStatus; /** Vu par le coordinateur : « À traiter », « Chez le coach ». */ manager?: boolean; size?: "sm" | "md" }) {
  const meta = statusMeta(status, manager);
  return (
    <StatusBadge tone={meta.tone} size={size}>
      {meta.label}
    </StatusBadge>
  );
}

/** Le match d'une demande : qui joue, puis sa date actuelle, domicile ou extérieur, salle. */
export function MatchLine({ match, timezone }: { match: DerogationMatchRefDto; timezone: string }) {
  return (
    <span className="text-reflow block min-w-0 flex-1">
      <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{match.opponentName ? requestTitle(match) : `${teamLabel(match)}, adversaire à confirmer`}</span>
      <span className="block text-sm text-muted">{[formatShortDateTime(match.matchDatetime, timezone), match.isHome === null ? null : match.isHome ? "Domicile" : "Extérieur", match.venueName ? displayName(match.venueName) : null].filter(Boolean).join(", ")}</span>
    </span>
  );
}
