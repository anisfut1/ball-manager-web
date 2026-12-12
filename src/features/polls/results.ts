import type { PollResultsDto } from "@/lib/api/polls";
import { expectedCount, percent } from "./format";

/** `?categories=U11,_none` → `["U11", null]` (`_none` = Sans catégorie). */
export function parseCategories(raw: string | string[] | null | undefined): (string | null)[] {
  const text = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const seen = new Set<string | null>();
  for (const part of text.split(",")) {
    const value = part.trim();
    if (value) seen.add(value === "_none" ? null : value);
  }
  return [...seen];
}

export function toggleCategory(selection: readonly (string | null)[], category: string | null): (string | null)[] {
  return selection.includes(category) ? selection.filter((c) => c !== category) : [...selection, category];
}

/** Options 1, 2, 3 empilées (choix unique seulement) ; sinon une barre simple par option. */
export const MAX_STACKED_OPTIONS = 3;
export const MIN_LABEL_SHARE = 10;

export type ChartMode = "stacked" | "options" | "rate";

export function chartMode(results: Pick<PollResultsDto, "answerType" | "options">): ChartMode {
  if (results.answerType === "text") return "rate";
  // Choix multiple : un répondant peut cocher plusieurs options, une barre empilée compterait des personnes en double.
  if (results.answerType === "multiple") return "options";
  return results.options.length > MAX_STACKED_OPTIONS ? "options" : "stacked";
}

export interface ChartRow {
  key: string;
  label: string;
  /** `undefined` : ligne « Tout le club » / « Sélection ». */
  category?: string | null;
  /** Attendus : répondu + joignables sans réponse (dénominateur du taux de réponse). */
  expected: number;
  answered: number;
  /** Joignables sans réponse (jamais `targeted − answered`). */
  noResponse: number;
  options: { id: string; label: string; count: number }[];
}

export function chartRows(results: PollResultsDto, selection: readonly (string | null)[]): ChartRow[] {
  const { totals } = results;
  return [
    { key: "all", label: selection.length ? "Sélection" : "Tout le club", expected: expectedCount(totals.answered, totals.noResponse), answered: totals.answered, noResponse: totals.noResponse, options: results.options },
    ...results.byCategory.map((c) => ({ key: String(c.category), label: c.label, category: c.category, expected: expectedCount(c.answered, c.noResponse), answered: c.answered, noResponse: c.noResponse, options: c.options })),
  ];
}

export interface Segment {
  key: string;
  label: string;
  value: number;
  /** 0, 1, 2 : `--chart-1..3` ; `none` : « Sans réponse ». */
  series: 0 | 1 | 2 | "none";
  /** Part de la barre, en %. */
  share: number;
  showValue: boolean;
  detail: string;
}

/** Segments d'une barre empilée à 100 % : une part par option, puis « Sans réponse ». */
export function stackedSegments(row: ChartRow): Segment[] {
  const parts = [...row.options.map((o, i) => ({ key: o.id, label: o.label, value: o.count, series: i as 0 | 1 | 2 })), { key: "none", label: "Sans réponse", value: row.noResponse, series: "none" as const }];
  const total = parts.reduce((n, p) => n + p.value, 0);
  return parts
    .filter((p) => p.value > 0)
    .map((p) => {
      const share = total > 0 ? (p.value / total) * 100 : 0;
      return { ...p, share, showValue: share >= MIN_LABEL_SHARE, detail: `${row.label} · ${p.label} : ${p.value} sur ${row.expected}, ${percent(p.value, row.expected)} %` };
    });
}

/** Barre de taux de réponse : répondu, puis sans réponse. */
export function rateSegments(row: ChartRow): Segment[] {
  const parts = [
    { key: "answered", label: "Ont répondu", value: row.answered, series: 0 as const },
    { key: "none", label: "Sans réponse", value: row.noResponse, series: "none" as const },
  ];
  const total = parts.reduce((n, p) => n + p.value, 0);
  return parts
    .filter((p) => p.value > 0)
    .map((p) => {
      const share = total > 0 ? (p.value / total) * 100 : 0;
      return { ...p, share, showValue: share >= MIN_LABEL_SHARE, detail: `${row.label} · ${p.label} : ${p.value} sur ${row.expected}, ${percent(p.value, row.expected)} %` };
    });
}
