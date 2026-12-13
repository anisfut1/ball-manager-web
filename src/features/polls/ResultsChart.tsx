"use client";

import { useId, useState } from "react";
import type { PollResultsDto } from "@/lib/api/polls";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import { cn } from "@/components/ui/cn";
import { percent, responseRate } from "./format";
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

const ROW_GRID = "grid grid-cols-[minmax(72px,120px)_minmax(0,1fr)] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(96px,150px)_minmax(0,1fr)_auto_auto]";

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
    <section className="surface-card flex flex-col gap-4 p-4 sm:p-6">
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

        {mode === "options" ? (
          <div className="flex flex-col gap-3">
            <p className="type-meta">Par option, part des répondants</p>
            {results.options.map((option) => {
              // Part des répondants (pas de la somme des options) : jamais plus de 100 %.
              const rate = percent(option.count, results.totals.answered);
              const share = results.totals.answered > 0 ? Math.min(100, (option.count / results.totals.answered) * 100) : 0;
              const text = `${option.label} : ${option.count} sur ${results.totals.answered} répondants, ${rate} % des répondants`;
              return (
                <div key={option.id} className="grid grid-cols-[minmax(72px,150px)_minmax(0,1fr)_auto] items-center gap-3">
                  <span className="text-sm text-foreground">{option.label}</span>
                  <div className="flex h-7 w-full">
                    <button type="button" data-option-bar={option.id} data-share={share.toFixed(2)} aria-label={text} style={{ width: `${share}%` }} onMouseEnter={() => setDetail(text)} onFocus={() => setDetail(text)} onMouseLeave={() => setDetail(null)} onBlur={() => setDetail(null)} className="h-full min-w-[2px] rounded-[4px] bg-chart-1 outline-none focus-visible:ring-2 focus-visible:ring-foreground" />
                  </div>
                  <span className="type-numeric text-sm text-foreground">
                    {option.count} · {rate} % des répondants
                  </span>
                </div>
              );
            })}
            <p className="type-meta pt-2">Taux de réponse par catégorie</p>
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          {rows.map((row) => (
            <div key={row.key} data-row={row.key} className={ROW_GRID}>
              <RowLabel row={row} selected={row.category !== undefined && selection.includes(row.category)} onToggle={onToggleCategory} onClear={onClearSelection} />
              <div className="col-start-2 sm:col-start-auto">
                <Bar segments={mode === "stacked" ? stackedSegments(row) : rateSegments(row)} onDetail={setDetail} />
              </div>
              <span className="type-numeric col-start-2 text-sm text-foreground sm:col-start-auto">{responseRate(row.answered, row.noResponse)} %</span>
              <span className="type-numeric col-start-2 text-[13px] text-muted sm:col-start-auto">
                {row.answered} / {row.expected}
              </span>
            </div>
          ))}
        </div>

        <p aria-live="polite" className="type-meta min-h-5">
          {detail ?? "Survolez ou sélectionnez un segment pour le détail."}
        </p>
      </div>

      <details className="group">
        <summary className="inline-flex min-h-9 cursor-pointer items-center text-[13px] font-medium text-muted hover:text-foreground">Voir les chiffres</summary>
        <div className="mt-3">
          <Table caption="Réponses par catégorie, en nombre de licenciés">
            <THead>
              <Tr>
                <Th>Catégorie</Th>
                {results.options.map((o) => (
                  <Th key={o.id} align="right">
                    {o.label}
                  </Th>
                ))}
                <Th align="right">Sans réponse</Th>
                <Th align="right">Répondu / attendus</Th>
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
                    {row.answered} / {row.expected}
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
