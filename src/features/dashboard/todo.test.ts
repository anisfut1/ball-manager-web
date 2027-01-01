import { expect, it } from "vitest";
import type { SheetToCheck } from "@/features/admin/stats-groups";
import type { DerogationListItemDto } from "@/lib/api/derogations";
import type { IssueDto } from "@/lib/api/issues";
import type { MatchSheetToCollectDto } from "@/lib/api/matchSheets";
import { todoRows, type TodoParts } from "./todo";

const NONE: TodoParts = { derogations: [], issues: [], access: 0, toCollect: [], toCheck: [], tables: 0, services: 0 };
const derogation = (dateDepot: string | null) => ({ dateDepot }) as DerogationListItemDto;
const titles = (parts: Partial<TodoParts>) => todoRows("/c/a", { ...NONE, ...parts }).rows.map((row) => [row.title, row.detail, row.href]);

it("une ligne par sujet, dans l'ordre, avec sa page ; zéro ne s'affiche pas", () => {
  expect(todoRows("/c/a", NONE)).toEqual({ rows: [], failed: false });
  const sheet = (matchDatetime: string) => ({ matchDatetime }) as MatchSheetToCollectDto;
  expect(
    titles({
      derogations: [derogation("04/01/2027"), derogation("02/01/2027 10:00")],
      issues: [{ type: "team_double_booking", title: "U13 F joue deux fois", context: "Samedi", relatedMatches: [] } as unknown as IssueDto],
      access: 2,
      toCheck: [{ title: "U13 F contre Agde" } as SheetToCheck],
      toCollect: [sheet("2027-01-05T19:00:00Z"), sheet("2026-12-29T19:00:00Z")],
      tables: 8,
      services: 1,
    }),
  ).toEqual([
    ["2 dérogations FBI", "La plus ancienne date du 2 janvier", "/c/a/admin/derogations"],
    ["1 anomalie", "U13 F joue deux fois", "/c/a/admin/issues"],
<<<<<<< HEAD
    ["2 demandes d'accès", "Des personnes attendent leur espace", "/c/a/joueurs/acces"],
=======
    ["2 demandes d'accès", "Des personnes attendent leur espace", "/c/a/joueurs"],
>>>>>>> 454185d3c01570ce25452d241ed7be2e2167ebb0
    ["1 feuille de match à vérifier", "U13 F contre Agde", "/c/a/admin/feuilles?vue=verifier"],
    ["2 feuilles de match à récupérer", expect.stringMatching(/^Semaine du (4 janvier|28 décembre)$/), "/c/a/admin/feuilles"],
    ["8 postes de table à pourvoir", "Cette semaine", "/c/a/tables"],
    ["1 service à vérifier", "Un échange automatique ne se fait plus", "/c/a/admin/sync"],
  ]);
});

it("date de dépôt inconnue : rien n'est inventé", () => {
  expect(titles({ derogations: [derogation(null)] })[0]![1]).toBe("On attend votre réponse");
  expect(titles({ derogations: [derogation("02/01/2027")] })[0]![1]).toBe("Déposée le 2 janvier");
});

it("une partie en panne se dit ; une partie réservée à un autre rôle se tait", () => {
  expect(todoRows("/c/a", { ...NONE, tables: 3, issues: null })).toMatchObject({ rows: [{ key: "tables" }], failed: true });
  expect(todoRows("/c/a", { ...NONE, derogations: undefined, issues: undefined })).toEqual({ rows: [], failed: false });
});
