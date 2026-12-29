// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EmarqueTrackingMatchDto } from "@/lib/api/emarqueTracking";

vi.mock("./RelaunchEmarqueButton", () => ({ RelaunchEmarqueButton: ({ matchId }: { matchId: string }) => <button>{`Relancer ${matchId}`}</button> }));

import { StatsGroups } from "./StatsGroups";

const match = (matchId: string, state: EmarqueTrackingMatchDto["state"], over: Partial<EmarqueTrackingMatchDto> = {}): EmarqueTrackingMatchDto => ({
  matchId, numero: "1480", matchDatetime: "2026-12-20T15:00:00Z", teamName: "U15 (F)", opponentName: `Adversaire ${matchId}`, isHome: true, scoreHome: 62, scoreAway: 55, state, sheetReceived: false,
  nextCheckAt: null, lastCheckAt: null, lastCheckResult: null, importedAt: null, problems: [], clubPlayersLinked: 0, clubPlayersTotal: 0, ...over,
});
const show = (matches: EmarqueTrackingMatchDto[]) => render(<StatsGroups matches={matches} clubId="club-1" clubSlug="club-a" />);
const group = (title: string) => screen.getByText(title).closest("details")!;

afterEach(cleanup);

describe("StatsGroups", () => {
  it("range chaque match dans son groupe ; seul « En attente » est ouvert", () => {
    show([match("p", "published"), match("n", "not_available"), match("w", "waiting"), match("l", "processing"), match("r", "needs_review"), match("e", "error")]);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("À vérifier2");
    expect(["En attente", "Sans feuille", "Publiées", "Comment ça marche"].map((title) => [title, group(title).open])).toEqual([["En attente", true], ["Sans feuille", false], ["Publiées", false], ["Comment ça marche", false]]);
    expect(within(group("En attente")).getByText("Lecture en cours")).toBeTruthy();
    expect(within(group("Sans feuille")).getByText("U15 (F) – Adversaire n")).toBeTruthy();
  });

  it("à vérifier : la raison, le lien vers la fiche, la relance", () => {
    show([match("r", "needs_review", { problems: ["Scores différents."] }), match("e", "error")]);
    expect(screen.getByText("Scores différents.")).toBeTruthy();
    expect(screen.getByText("La feuille n'a pas pu être lue.")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Vérifier le match" })[0]!.getAttribute("href")).toBe("/c/club-a/matchs/r?tab=emarque");
    expect(screen.getByRole("button", { name: "Relancer r" })).toBeTruthy();
  });

  it("rien à vérifier : le dit ; un groupe vide est masqué", () => {
    show([match("p", "published")]);
    expect(screen.getByText("Rien à vérifier, tout est à jour")).toBeTruthy();
    for (const title of ["En attente", "Sans feuille"]) expect(screen.queryByText(title)).toBeNull();
  });

  it("garde le résultat du dernier essai, absent de la fiche du match", () => {
    show([match("w", "waiting", { nextCheckAt: "2026-12-25T09:15:00Z", lastCheckAt: "2026-12-25T01:15:00Z", lastCheckResult: "Identifiants FBI refusés" })]);
    expect(screen.getByText("Prochain essai ven. 25 déc., 10:15")).toBeTruthy();
    expect(screen.getByText("Dernier essai ven. 25 déc., 02:15 : Identifiants FBI refusés")).toBeTruthy();
  });

  it("une lecture en cours ne se relance pas ; les plus récents d'abord", () => {
    show([match("vieux", "processing", { matchDatetime: "2026-12-01T15:00:00Z" }), match("neuf", "waiting")]);
    expect(within(group("En attente")).getAllByRole("link", { name: /^U15/ }).map((l) => l.textContent)).toEqual(["U15 (F) – Adversaire neuf", "U15 (F) – Adversaire vieux"]);
    expect(screen.queryByRole("button", { name: "Relancer vieux" })).toBeNull();
  });

  it("publiées : signale les joueurs non rattachés, et rien si tout va bien", () => {
    show([match("a", "published", { clubPlayersLinked: 8, clubPlayersTotal: 10 }), match("b", "published", { clubPlayersLinked: 9, clubPlayersTotal: 10 }), match("c", "published", { clubPlayersLinked: 10, clubPlayersTotal: 10 })]);
    expect(screen.getAllByText(/non rattaché/).map((e) => e.textContent)).toEqual(["2 joueurs non rattachés", "1 joueur non rattaché"]);
  });

  it("informations de chaque match : heure, date de lecture, joueurs rattachés, bouton « Ouvrir le match »", () => {
    const read = { importedAt: "2026-12-20T18:10:00Z", clubPlayersLinked: 8, clubPlayersTotal: 10 };
    show([match("p", "published", read), match("r", "needs_review", read), match("w", "waiting"), match("n", "not_available")]);
    expect(screen.getAllByText(/dim\. 20 déc\., 16:00 · 62 – 55 · Rencontre 1480/)).toHaveLength(4);
    expect(screen.getAllByText("Lu le dim. 20 déc., 19:10 · Joueurs du club rattachés : 8/10")).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: /^Ouvrir le match/ }).map((l) => l.getAttribute("href"))).toEqual(["w", "n", "p"].map((id) => `/c/club-a/matchs/${id}?tab=emarque`));
  });
});

it("US-04 : une feuille déposée est annoncée comme reçue, sans relance vers FBI", () => {
  show([match("m1", "processing", { sheetReceived: true })]);
  expect(screen.getByText("Feuille reçue, statistiques pas encore lues")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Relancer m1" })).toBeNull();
});
