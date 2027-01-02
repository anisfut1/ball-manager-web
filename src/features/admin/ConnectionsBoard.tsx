"use client";

import { useState } from "react";
import { ChevronDown, CloudOff, RefreshCw } from "lucide-react";
import { ActionStatus } from "@/components/ui/ActionStatus";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataList } from "@/components/ui/DataList";
import { RetryButton } from "@/components/ui/RetryButton";
import { RowLine } from "@/components/ui/RowLine";
import { Sheet } from "@/components/ui/Sheet";
import { EmptyState } from "@/components/ui/States";
import type { IntegrationStatusDto, SyncRunDto } from "@/lib/api/integrations";
import { moment, runBadge, runText, type Connection, type ConnectionKey } from "./connections";
import { useFfbbUpdate } from "./use-ffbb-update";

const RECENT = 3;

/** « Connexions » (plan 38) : les cinq services et les dernières mises à jour. Chaque lecture en panne (`null`) se dit dans son bloc. */
export function ConnectionsBoard({ clubId, clubSlug, rows, ffbb, runs, now, timeZone }: { clubId: string; clubSlug: string; rows: readonly Connection[]; ffbb: IntegrationStatusDto["ffbb"] | null; runs: readonly SyncRunDto[] | null; now: string; timeZone: string }) {
  const [panel, setPanel] = useState<"ffbb" | "computer" | null>(null);
  const ffbbUpdate = useFfbbUpdate(clubId);
  const admin = `/c/${clubSlug}/admin`;
  const pages: Partial<Record<ConnectionKey, string>> = { fbi: `${admin}/integrations/fbi`, sheets: `${admin}/feuilles?vue=toutes`, reminders: `${admin}/settings?ouvrir=pause` };
  const computer = rows.find((row) => row.key === "computer");
  return (
    <div className="grid items-start gap-x-8 gap-y-9 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        {rows.some((row) => row.badge === null) ? <EmptyState compact icon={<CloudOff />} title="Une partie de l'état est indisponible" description="Les échanges continuent, seul leur état n'a pas pu être lu." action={<RetryButton />} /> : null}
        <ul aria-label="Services" className="surface-card divide-y divide-border px-5 sm:px-6">
          {rows.map((row) => {
            const line = {
              title: row.title,
              detail: row.detail,
              aside: row.badge ? (
                <StatusBadge size="sm" tone={row.badge.tone}>
                  {row.badge.label}
                </StatusBadge>
              ) : null,
              children: row.action ? <span className="block text-sm text-foreground">{row.action}</span> : null,
            };
            const href = pages[row.key];
            return href ? <RowLine key={row.key} {...line} href={href} /> : <RowLine key={row.key} {...line} onOpen={() => setPanel(row.key === "ffbb" ? "ffbb" : "computer")} />;
          })}
        </ul>
        {computer?.action ? (
          <div className="surface-card p-5 sm:p-6">
            <h2 className="type-card text-foreground">L&apos;ordinateur du club est éteint ?</h2>
            <p className="text-reflow mt-1 text-[15px] text-muted">Il lit FBI pour le club. Allumez-le et laissez la session ouverte : il reprend les demandes en attente.</p>
          </div>
        ) : null}
      </div>

      <Updates runs={runs} now={now} timeZone={timeZone} />

      <Sheet open={panel === "ffbb"} onClose={() => setPanel(null)} title="FFBB" description="Calendrier, résultats et classements">
        <div className="flex flex-col gap-5">
          <DataList
            items={[
              { label: "Dernière mise à jour", value: ffbb ? (ffbb.lastSyncAt ? moment(ffbb.lastSyncAt, now, timeZone) : "Jamais") : "Indisponible" },
              { label: "Résultat", value: ffbb?.lastSyncStatus ? <StatusBadge tone={runBadge(ffbb.lastSyncStatus).tone}>{runBadge(ffbb.lastSyncStatus).label}</StatusBadge> : "—" },
            ]}
          />
          <p className="text-[15px] text-muted">Vérifiée environ toutes les heures en journée. Vous n&apos;avez rien à lancer, sauf pour voir un changement tout de suite.</p>
          <Button size="lg" onClick={ffbbUpdate.update} loading={ffbbUpdate.pending}>
            Mettre à jour maintenant
          </Button>
          <ActionStatus status={ffbbUpdate.status} />
        </div>
      </Sheet>
      {computer ? (
        <Sheet open={panel === "computer"} onClose={() => setPanel(null)} title="Ordinateur du club" description={computer.detail}>
          <div className="flex flex-col gap-4">
            {computer.badge ? <StatusBadge tone={computer.badge.tone}>{computer.badge.label}</StatusBadge> : null}
            <p className="text-reflow text-base text-muted">Il lit FBI pour le club : feuilles de match, licences, calendrier et dérogations. Il passe toutes les 15 minutes quand il est allumé, session ouverte.</p>
            <p className="text-reflow text-base text-muted">Éteint quelques jours, rien n&apos;est perdu : les demandes attendent. Après 7 jours, une feuille de match est à relancer depuis Feuilles.</p>
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}

function Updates({ runs, now, timeZone }: { runs: readonly SyncRunDto[] | null; now: string; timeZone: string }) {
  const [all, setAll] = useState(false);
  const shown = runs?.slice(0, all ? 10 : RECENT) ?? [];
  return (
    <section aria-labelledby="updates" className="flex flex-col gap-3">
      <header className="flex min-h-11 items-center justify-between gap-4 px-1">
        <h2 id="updates" className="type-section text-foreground">
          Dernières mises à jour
        </h2>
        {runs && runs.length > RECENT ? (
          <Button variant="ghost" size="sm" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? "Moins" : "Toutes"}
          </Button>
        ) : null}
      </header>
      {runs === null ? (
        <EmptyState compact icon={<CloudOff />} title="Dernières mises à jour indisponibles" action={<RetryButton />} />
      ) : runs.length === 0 ? (
        <EmptyState compact icon={<RefreshCw />} title="Aucune mise à jour pour l'instant" />
      ) : (
        <ol className="surface-card divide-y divide-border px-5 sm:px-6">
          {shown.map((run) => (
            <li key={run.id}>
              {run.errorLog ? (
                <details className="group">
                  <summary className="focus-ring flex min-h-16 cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
                    <RunLine run={run} now={now} timeZone={timeZone} />
                    <ChevronDown aria-hidden className="size-[18px] shrink-0 text-subtle transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="text-reflow mb-4 rounded-[var(--radius-md)] bg-surface-sunken px-4 py-3 font-mono text-xs text-foreground">{run.errorLog}</p>
                </details>
              ) : (
                <div className="flex min-h-16 items-center gap-3 py-3">
                  <RunLine run={run} now={now} timeZone={timeZone} />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function RunLine({ run, now, timeZone }: { run: SyncRunDto; now: string; timeZone: string }) {
  const badge = runBadge(run.status);
  return (
    <>
      <span className="text-reflow min-w-0 flex-1">
        <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">{run.provider.toUpperCase()}</span>
        <span className="block text-sm text-muted">{runText(run, now, timeZone)}</span>
      </span>
      <StatusBadge size="sm" tone={badge.tone}>
        {badge.label}
      </StatusBadge>
    </>
  );
}
