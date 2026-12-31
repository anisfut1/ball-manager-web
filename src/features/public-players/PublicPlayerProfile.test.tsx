// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PublicPlayerProfileDto } from "@/lib/api/publicMatches";
import { formatMinutes, PublicPlayerProfile } from "./PublicPlayerProfile";

afterEach(cleanup);

const match = (matchId: string, over: object = {}) => ({ matchId, matchDatetime: "2026-12-19T14:00:00.000Z", isHome: true, teamName: "U13 F", opponentName: "AS DU MOULIN", scoreHome: 41, scoreAway: 35, result: "WIN", points: 12, secondsPlayed: 1080, jerseyNumber: "7", isCaptain: true, ...over });
const profileOf = (over: object = {}) =>
  ({
    player: { id: "l1", firstName: "Lina", lastName: "Exemple", photoUrl: null, categoryLabel: "U13" },
    season: { matchesPlayed: 7, wins: 4, losses: 3, matchesWithStats: 7, totalPoints: 58, pointsPerMatch: 8.3, threePointsMade: 6, freeThrowsMade: 9, secondsPlayed: 7500, bestPoints: 16, bestPointsMatchId: "r2" },
    recentMatches: [match("r1"), match("r2", { isHome: false, opponentName: "UNION DU LAC", points: 16, result: "LOSS", isCaptain: false })],
    tables: { done: 4, upcoming: 1, byRole: [{ role: "SCORER", count: 3 }, { role: "TIMEKEEPER", count: 1 }] },
    nextMatch: { matchId: "n1", matchDatetime: "2027-01-09T14:00:00.000Z", isHome: true, teamName: "U13 F", opponentName: "ETOILE DU PORT" },
    teams: [{ id: "t13", name: "U13 F", relation: "PLAYER" }, { id: "t9", name: "U9 M", relation: "COACH" }],
    ...over,
  }) as unknown as PublicPlayerProfileDto;
const show = (over?: object) => render(<PublicPlayerProfile profile={profileOf(over)} clubName="Club Démo" matchBasePath="/public/demo/matchs" />);
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");

describe("Fiche joueur : rien ne disparaît", () => {
  it("nom, équipes jouées et coachées, club", () => {
    show();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("LinaExemple");
    for (const part of ["U13 F, coach U9 M", "Club Démo"]) expect(text()).toContain(part);
  });

  it("saison : bilan, chiffres, détail des tirs, temps de jeu, meilleur match", () => {
    show();
    for (const part of ["4 victoires, 3 défaites", "58", "8,3", "6 tirs à 3 points, 9 lancers francs, 2 h 05 de jeu", "Meilleur match : 16 points", "à Union du Lac"]) expect(text()).toContain(part);
    expect(screen.getByRole("link", { name: /Meilleur match/ }).getAttribute("href")).toBe("/public/demo/matchs/r2?tab=statistiques");
  });

  it("prochain match et derniers matchs : date, score, issue, numéro, capitaine, points, minutes", () => {
    show();
    for (const part of ["U13 F contre Etoile du Port", "Samedi 9 janvier", "15:00", "À domicile", "contre AS du Moulin", "19 déc.", "41 à 35", "victoire, U13 F, n° 7, capitaine", "défaite, U13 F, n° 7", "12 pts", "18 min"]) expect(text()).toContain(part);
  });

  it("tables tenues, par rôle, et à venir", () => {
    show();
    for (const part of ["4 tables tenues", "Marqueur 3 fois, chronométreur 1 fois", "1 à venir"]) expect(text()).toContain(part);
  });

  it("rien publié : un tiret, jamais un zéro inventé", () => {
    show({ season: { matchesPlayed: 0, wins: 0, losses: 0, matchesWithStats: 0, totalPoints: 0, pointsPerMatch: null, threePointsMade: 0, freeThrowsMade: 0, secondsPlayed: 0, bestPoints: null, bestPointsMatchId: null }, recentMatches: [], nextMatch: null, tables: { done: 0, upcoming: 0, byRole: [] }, teams: [] });
    expect(screen.getAllByText("–")).toHaveLength(2);
    for (const part of ["U13", "Aucun match publié cette saison pour l'instant", "Aucune table tenue cette saison"]) expect(text()).toContain(part);
    expect(screen.queryByText("Prochain match")).toBeNull();
  });

  it("temps de jeu", () => {
    expect([formatMinutes(1080), formatMinutes(3600), formatMinutes(7500)]).toEqual(["18 min", "1 h 00", "2 h 05"]);
  });
});
