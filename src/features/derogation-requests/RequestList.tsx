"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, ChevronRight, Plus } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ChoiceSegments } from "@/components/ui/ChoiceSegments";
import { FilterBar } from "@/components/ui/FilterBar";
import { SectionHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/States";
import { Toast } from "@/components/ui/Toast";
import { cn } from "@/components/ui/cn";
import { displayName } from "@/lib/ui/display-name";
import { rememberInUrl } from "@/lib/ui/remember-in-url";
import type { DerogationRequestStatus, DerogationRequestSummaryDto } from "@/lib/api/derogationRequests";
import type { DerogationSource } from "./client";
import { DeleteRequestButton } from "./DeleteRequestButton";
import { ACTIVE_STATUSES, awaitsMe, briefDateTime, formatRelative, isArchivedRequest, requestTitle, statusMeta } from "./labels";
import { RequestStatusBadge } from "./parts";
import { useSay } from "@/lib/ui/tone";

const ALL: readonly DerogationRequestStatus[] = [...ACTIVE_STATUSES, "COMPLETED", "CANCELLED"];

/**
 * Demandes de dérogation internes : suivi du coach ou boîte du coordinateur (plan 38). Deux vues, un filtre par état,
 * « + » ; ce qui attend la réponse de la personne passe en premier. Données déjà filtrées par l'API selon les droits.
 */
export function RequestSections({
  requests,
  manager,
  timezone,
  basePath,
  canCreate = false,
  source,
  onDeleted,
  now: rendered,
}: {
  requests: DerogationRequestSummaryDto[];
  manager: boolean;
  timezone: string;
  basePath: string;
  canCreate?: boolean;
  /** Pour le bouton Supprimer des archives (coordinateur) ; absent : pas de suppression. */
  source?: DerogationSource;
  onDeleted?: (id: string) => void;
  /** Heure du serveur, quand c'est lui qui dessine la page : même « il y a 5 min » des deux côtés. */
  now?: string;
}) {
  const say = useSay();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [now] = useState(() => (rendered ? new Date(rendered) : new Date()));
  const [deleted, setDeleted] = useState(false);
  useEffect(() => {
    if (!deleted) return;
    const timer = setTimeout(() => setDeleted(false), 4000);
    return () => clearTimeout(timer);
  }, [deleted]);
  const remove = (id: string) => {
    setDeleted(true);
    if (onDeleted) onDeleted(id);
    else router.refresh();
  };
  const archives = params.get("vue") === "archives";
  const states = archives ? ALL : ACTIVE_STATUSES;
  const status = states.find((s) => s === params.get("etat")) ?? null;
  const inView = requests.filter((r) => isArchivedRequest(r, now) === archives);
  const shown = inView.filter((r) => !status || r.status === status);
  const waiting = archives ? [] : shown.filter((r) => awaitsMe(r, manager));
  const rest = shown.filter((r) => !waiting.includes(r));
  const newHref = `${basePath}/nouvelle`;
  const choose = (next: DerogationRequestStatus | null) => rememberInUrl({ etat: next });
  const add = canCreate ? (
    <ButtonLink href={newHref} variant="primary" className="max-md:size-[50px] max-md:p-0 md:ml-auto" icon={<Plus />}>
      <span className="max-md:sr-only">Nouvelle demande</span>
    </ButtonLink>
  ) : null;
  const list = (items: DerogationRequestSummaryDto[]) => (
    <ul className="surface-card divide-y divide-border px-5">
      {items.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-x-3">
          <RequestRow request={r} manager={manager} timezone={timezone} href={`${basePath}/${r.id}`} now={now} />
          {archives && manager && source && (r.status === "COMPLETED" || r.status === "CANCELLED") ? <DeleteRequestButton source={source} requestId={r.id} title={requestTitle(r.match)} onDeleted={remove} /> : null}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <ChoiceSegments
          label="Vue"
          value={archives ? "archives" : "active"}
          onChange={(next) => rememberInUrl({ vue: next === "archives" ? "archives" : null, etat: null })}
          className="md:w-[17rem]"
          items={[
            { value: "active", label: "En cours" },
            { value: "archives", label: "Archives" },
          ]}
        />
        <div className="min-w-0 md:flex-1">
          <FilterBar label={status ? statusMeta(status, manager).label : "Tous les états"} resetHref={status ? `${pathname}${archives ? "?vue=archives" : ""}` : null} add={add}>
            {(close) => (
              <div role="group" aria-label="État" className="grid grid-cols-2 gap-2">
                {[null, ...states].map((s) => {
                  const on = s === status;
                  return (
                    <button
                      key={s ?? "tous"}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        close();
                        choose(s);
                      }}
                      className={cn("min-h-[54px] rounded-[var(--radius-md)] px-3 text-[15px] font-semibold tracking-[-0.02em] transition-colors", on ? "bg-foreground text-surface-raised" : "bg-surface-sunken text-foreground hover:bg-[#dfdfe4]")}
                    >
                      {s ? statusMeta(s, manager).label : "Tous les états"}
                    </button>
                  );
                })}
              </div>
            )}
          </FilterBar>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          compact={requests.length > 0}
          icon={<CalendarClock />}
          title={status ? "Aucune demande dans cet état" : archives ? "Aucune demande archivée" : requests.length ? "Aucune demande en cours" : "Aucune demande de dérogation"}
          description={
            status
              ? "Les autres demandes sont masquées par le filtre."
              : archives
                ? "Les demandes terminées, annulées ou dont le match est passé arrivent ici."
                : requests.length
                  ? "Les demandes terminées sont dans les archives."
                  : manager
                    ? "Les demandes des coachs apparaîtront ici dès leur envoi."
                    : say("Besoin de déplacer un match ? Choisis le match et le créneau : le coordinateur reçoit ta demande.", "Besoin de déplacer un match ? Choisissez le match et le créneau : le coordinateur reçoit votre demande.")
          }
          action={
            status ? (
              <Button onClick={() => choose(null)}>Tout afficher</Button>
            ) : canCreate && !archives && !requests.length ? (
              <ButtonLink href={newHref}>Nouvelle demande</ButtonLink>
            ) : undefined
          }
        />
      ) : null}

      {waiting.length ? (
        <section aria-labelledby="sec-waiting" className="flex flex-col gap-3">
          <SectionHeader id="sec-waiting" title={say("On attend ta réponse", "On attend votre réponse")} className="px-1" action={<Count n={waiting.length} />} />
          {list(waiting)}
        </section>
      ) : null}
      {rest.length ? (
        <section aria-labelledby="sec-rest" className="flex flex-col gap-3">
          <SectionHeader
            id="sec-rest"
            title={archives ? "Archives" : "En cours"}
            className="px-1"
            action={
              <Count n={rest.length} />
            }
          />
          {list(rest)}
        </section>
      ) : null}
      {deleted ? <Toast message="Demande supprimée" /> : null}
    </div>
  );
}

const Count = ({ n }: { n: number }) => (
  <span className="type-numeric text-sm text-muted">
    {n} demande{n > 1 ? "s" : ""}
  </span>
);

function RequestRow({ request: r, manager, timezone, href, now }: { request: DerogationRequestSummaryDto; manager: boolean; timezone: string; href: string; now: Date }) {
  const info = [r.requestedVenue ? displayName(r.requestedVenue.name) : "Extérieur", manager ? r.requesterDisplayName : null, r.isCustomWeekday ? "En semaine" : null].filter(Boolean).join(", ");
  return (
    <Link href={href} className="row-link @container flex min-w-0 flex-1 basis-60 items-center gap-3 py-4">
      <span className="grid min-w-0 flex-1 gap-x-6 gap-y-1 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_8.5rem] @3xl:items-center">
        <span className="text-reflow min-w-0">
          <span className="flex items-start justify-between gap-3">
            <span className="text-reflow min-w-0 text-base font-semibold leading-snug tracking-[-0.02em] text-foreground">{r.match.opponentName ? requestTitle(r.match) : `${requestTitle(r.match)}, adversaire à confirmer`}</span>
            <span className="shrink-0 @3xl:hidden">
              <RequestStatusBadge request={r} manager={manager} size="sm" />
            </span>
          </span>
          <span className="type-numeric mt-1 flex flex-wrap items-center gap-x-1.5 text-[15px]">
            <s className="text-muted">
              <span className="sr-only">Aujourd&apos;hui : </span>
              {briefDateTime(r.originalScheduledAt, timezone)}
            </s>
            <ChevronRight aria-hidden className="size-3.5 shrink-0 text-subtle" />
            <span className="font-semibold text-foreground">
              <span className="sr-only">Demandé : </span>
              {briefDateTime(r.requestedStartAt, timezone)}
            </span>
          </span>
        </span>
        <span className="text-reflow min-w-0 text-sm text-muted">
          <span className="block">{info}</span>
          {r.lastMessage ? (
            <span className="line-clamp-2">
              {r.lastMessage.type === "USER" ? `${r.lastMessage.authorDisplayName} : «\u00a0${r.lastMessage.excerpt}\u00a0»` : r.lastMessage.excerpt}, {formatRelative(r.lastMessageAt, now, timezone)}
            </span>
          ) : null}
        </span>
        <span className="hidden justify-self-end @3xl:block">
          <RequestStatusBadge request={r} manager={manager} size="sm" />
        </span>
      </span>
      <ChevronRight aria-hidden strokeWidth={1.75} className="row-chevron size-4 shrink-0 text-subtle" />
    </Link>
  );
}
