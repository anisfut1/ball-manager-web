import { issueText } from "@/features/admin/issue-text";
import { parseFbiDate } from "@/features/admin/derogation-groups";
import type { SheetToCheck } from "@/features/admin/stats-groups";
import type { DerogationListItemDto } from "@/lib/api/derogations";
import type { IssueDto } from "@/lib/api/issues";
import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";
import { groupByWeek } from "@/features/match-sheets/match-sheets";

export type TodoKey = "derogations" | "issues" | "access" | "collect" | "check" | "tables" | "services";

export interface TodoRow {
  key: TodoKey;
  count: number;
  title: string;
  detail: string;
  href: string;
}

/** `undefined` : pas pour ce rôle. `null` : n'a pas pu être lu. */
type Part<T> = T | null | undefined;

export interface TodoParts {
  derogations: Part<readonly DerogationListItemDto[]>;
  /** Anomalies de planning et écarts avec FBI, sans les feuilles. */
  issues: Part<readonly IssueDto[]>;
  /** Comptes et liens qui attendent une décision de cette personne. */
  access: Part<number>;
  toCollect: Part<readonly MatchSheetToCollectDto[]>;
  toCheck: Part<readonly SheetToCheck[]>;
  /** Postes de table sans personne, cette semaine. */
  tables: Part<number>;
  services: Part<number>;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** Depuis quand la plus ancienne attend, quand FBI donne la date de dépôt. */
function oldest(derogations: readonly DerogationListItemDto[]): string {
  const dates = derogations.flatMap((d) => parseFbiDate(d.dateDepot) ?? []);
  if (dates.length === 0) return "On attend votre réponse";
  const day = new Date(Math.min(...dates)).toLocaleDateString("fr-FR", { timeZone: "UTC", day: "numeric", month: "long" });
  return dates.length === 1 && derogations.length === 1 ? `Déposée le ${day}` : `La plus ancienne date du ${day}`;
}

/** Ce qui attend la personne, une ligne par sujet, seulement ce qui n'est pas à zéro. `failed` : une partie n'a pas été lue. */
export function todoRows(base: string, parts: TodoParts): { rows: TodoRow[]; failed: boolean } {
  const { derogations, issues, access, toCollect, toCheck, tables, services } = parts;
  const candidates: (TodoRow | null)[] = [
    derogations ? { key: "derogations", count: derogations.length, title: plural(derogations.length, "dérogation FBI", "dérogations FBI"), detail: oldest(derogations), href: `${base}/admin/derogations` } : null,
    issues ? { key: "issues", count: issues.length, title: plural(issues.length, "anomalie"), detail: issues[0] ? issueText(issues[0]).title : "", href: `${base}/admin/issues` } : null,
    access ? { key: "access", count: access, title: plural(access, "demande d'accès", "demandes d'accès"), detail: access > 1 ? "Des personnes attendent leur espace" : "Une personne attend son espace", href: `${base}/joueurs/acces` } : null,
    toCheck ? { key: "check", count: toCheck.length, title: `${plural(toCheck.length, "feuille")} de match à vérifier`, detail: toCheck[0]?.title ?? "", href: `${base}/admin/feuilles?vue=verifier` } : null,
    toCollect ? { key: "collect", count: toCollect.length, title: `${plural(toCollect.length, "feuille")} de match à récupérer`, detail: groupByWeek(toCollect)[0]?.label ?? "", href: `${base}/admin/feuilles` } : null,
    tables ? { key: "tables", count: tables, title: `${plural(tables, "poste")} de table à pourvoir`, detail: "Cette semaine", href: `${base}/tables` } : null,
    services ? { key: "services", count: services, title: `${plural(services, "service")} à vérifier`, detail: "Un échange automatique ne se fait plus", href: `${base}/admin/integrations` } : null,
  ];
  return { rows: candidates.filter((row): row is TodoRow => row !== null && row.count > 0), failed: Object.values(parts).includes(null) };
}
