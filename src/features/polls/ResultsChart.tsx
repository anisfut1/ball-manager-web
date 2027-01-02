"use client";

import { useId, useState } from "react";
import type { PollResultsDto } from "@/lib/api/polls";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import { cn } from "@/components/ui/cn";
import { responseRate } from "./format";
import { chartMode, chartRows, rateSegments, stackedSegments, type ChartRow, type Segment } from "./results";

const SERIES_CLASS: Record<Segment["series"], string> = {
  0: "bg-chart-1 text-surface-raised",
  1: "bg-chart-2 text-surface-raised",
  2: "bg-chart-3 text-foreground",
  none: "border border-border-strong bg-surface-sunken text-foreground",
};

function Swatch({ series }: { series: Segment["series"] }) {
  return <span aria-hidden className={cn("inline-block size-3 rounded-[3px]", SERIES_CLASS[series])} />;
}

/** Barre : segments séparés de 2 px, extrémités arrondies à 4 px, valeur écrite si le segment est assez large. */
function Bar({ segments, onDetail }: { segments: Segment[]; onDetail: (text: string | null) => void }) {
  return (
    <div className="flex h-7 w-full gap-[2px]">
      {segments.length === 0 ? <span className="h-full w-full rounded-[4px] border border-border-strong bg-surface-sunken" /> : null}
      {segments.map((segment) => (
        <button
          key={segment.key}
          type="button"
          data-segment={segment.key}
          data-share={segment.share.toFixed(2)}
          aria-label={segment.detail}
          style={{ width: `${segment.share}%` }}
          onMouseEnter={() => onDetail(segment.detail)}
          onFocus={() => onDetail(segment.detail)}
          onMouseLeave={() => onDetail(null)}
          onBlur={() => onDetail(null)}
          className={cn("type-numeric h-full min-w-0 rounded-[4px] text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-foreground", SERIES_CLASS[segment.series])}
        >
          {segment.showValue ? segment.value : null}
        </button>
      ))}
    </div>
  );
}

function RowLabel({ row, selected, onToggle, onClear }: { row: ChartRow; selected: boolean; onToggle: (category: string | null) => void; onClear: () => void }) {
  const isAll = row.category === undefined;
  if (isAll && row.label === "Tout le club") return <span className="text-sm font-medium text-foreground">{row.label}</span>;
  return (
    <button type="button" aria-pressed={isAll ? true : selected} onClick={() => (isAll ? onClear() : onToggle(row.category ?? null))} className={cn("min-h-9 text-left text-sm hover:underline", isAll || selected ? "font-medium text-foreground" : "text-muted")}>
      {row.label}
    </button>
  );
}

/** Téléphone : nom et chiffres sur une ligne, barre dessous sur toute la largeur. Plus large : tout sur une ligne, barres alignées. */
const ROW_GRID = "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(96px,150px)_minmax(0,1fr)_3rem_5rem]";

export function ResultsChart({ results, selection, onToggleCategory, onClearSelection }: { results: PollResultsDto; selection: readonly (string | null)[]; onToggleCategory: (category: string | null) => void; onClearSelection: () => void }) {
  const titleId = useId();
  const [detail, setDetail] = useState<string | null>(null);
  const mode = chartMode(results);
  const rows = chartRows(results, selection);
  const optionSeries = results.options.slice(0, 3);

  const legend =
    mode === "stacked"
      ? [...optionSeries.map((o, i) => ({ key: o.id, label: o.label, series: i as 0 | 1 | 2 })), { key: "none", label: "Sans réponse", series: "none" as const }]
      : [
          { key: "answered", label: "Ont répondu", series: 0 as const },
          { key: "none", label: "Sans réponse", series: "none" as const },
        ];

  return (
    <section className="surface-card flex flex-col gap-4 p-5 sm:p-6">
      <div role="figure" aria-labelledby={titleId} className="flex flex-col gap-4">
        <h2 id={titleId} className="type-section text-foreground">
          Réponses par catégorie
        </h2>
        <ul aria-label="Légende" className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-foreground">
          {legend.map((item) => (
            <li key={item.key} className="flex items-center gap-1.5">
              <Swatch series={item.series} />
              {item.label}
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-3 sm:gap-2">
          {rows.map((row) => (
            <div key={row.key} data-row={row.key} className={ROW_GRID}>
              <RowLabel row={row} selected={row.category !== undefined && selection.includes(row.category)} onToggle={onToggleCategory} onClear={onClearSelection} />
              <div className="order-last col-span-3 sm:order-none sm:col-span-1">
                <Bar segments={mode === "stacked" ? stackedSegments(row) : rateSegments(row)} onDetail={setDetail} />
              </div>
              <span className="type-numeric text-sm text-foreground sm:text-right">{responseRate(row.answered, row.noResponse)} %</span>
              <span className="type-numeric text-[13px] text-muted">
                {row.answered} sur {row.expected}
              </span>
            </div>
          ))}
        </div>

        <p aria-live="polite" className="type-meta min-h-5">
          {detail ?? "Touchez une partie de barre pour son détail."}
        </p>
      </div>

      <details className="group">
        <summary className="inline-flex min-h-9 cursor-pointer items-center text-[13px] font-medium text-muted hover:text-foreground">Voir les chiffres</summary>
        <div className="mt-3">
          <Table caption="Réponses par catégorie, en nombre de personnes">
            <THead>
              <Tr>
                <Th>Catégorie</Th>
                {results.options.map((o) => (
                  <Th key={o.id} align="right">
                    {o.label}
                  </Th>
                ))}
                <Th align="right">Sans réponse</Th>
                <Th align="right">Réponses</Th>
              </Tr>
            </THead>
            <TBody>
              {rows.map((row) => (
                <Tr key={row.key}>
                  <Td>{row.label}</Td>
                  {results.options.map((o) => (
                    <Td key={o.id} align="right" numeric>
                      {row.options.find((x) => x.id === o.id)?.count ?? 0}
                    </Td>
                  ))}
                  <Td align="right" numeric>
                    {row.noResponse}
                  </Td>
                  <Td align="right" numeric>
                    {row.answered} sur {row.expected}
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </div>
      </details>
    </section>
  );
}
