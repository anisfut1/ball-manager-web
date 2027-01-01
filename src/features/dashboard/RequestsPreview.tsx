import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ListLink } from "./ListLink";
import { SectionHeader } from "@/components/ui/PageHeader";
import { awaitsMe, formatRelative, isArchivedRequest, requestTitle } from "@/features/derogation-requests/labels";
import { RequestStatusBadge } from "@/features/derogation-requests/parts";
import type { DerogationRequestSummaryDto } from "@/lib/api/derogationRequests";

const SHOWN = 4;

/** Demandes de dérogation du club en cours : celles qui attendent la personne d'abord. Vouvoiement : espace du club. */
export function RequestsPreview({ requests, manager, timezone, base, now }: { requests: readonly DerogationRequestSummaryDto[]; manager: boolean; timezone: string; base: string; now: Date }) {
  const active = requests.filter((r) => !isArchivedRequest(r, now));
  const sorted = [...active.filter((r) => awaitsMe(r, manager)), ...active.filter((r) => !awaitsMe(r, manager))];
  const waiting = active.filter((r) => awaitsMe(r, manager)).length;
  return (
    <section aria-labelledby="requests" className="flex flex-col gap-3">
      <SectionHeader id="requests" title={manager ? "Demandes de dérogation" : "Vos demandes de dérogation"} className="px-1" action={<ListLink href={`${base}/derogations`} label="Toutes" name="Toutes les demandes de dérogation" />} />
      {sorted.length === 0 ? (
        <p className="surface-card p-5 text-base text-muted">Aucune demande en cours.</p>
      ) : (
        <ul className="surface-card divide-y divide-border px-5">
          {sorted.slice(0, SHOWN).map((request) => (
            <li key={request.id}>
              <Link href={`${base}/derogations/${request.id}`} className="row-link flex min-h-16 items-center gap-4 py-3">
                <span className="text-reflow min-w-0 flex-1">
                  <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{requestTitle(request.match)}</span>
                  <span className="block text-sm text-muted first-letter:uppercase">{formatRelative(request.lastMessageAt, now, timezone)}</span>
                </span>
                <RequestStatusBadge request={request} manager={manager} />
                <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-[18px] shrink-0 text-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {active.length > SHOWN ? <p className="px-1 text-sm text-muted">{`${active.length} en cours${waiting ? `, dont ${waiting} ${waiting > 1 ? "attendent" : "attend"} votre réponse` : ""}`}</p> : null}
    </section>
  );
}
