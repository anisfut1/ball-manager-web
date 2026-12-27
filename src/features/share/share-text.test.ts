import { describe, expect, it } from "vitest";
import { groupTeamName, matchShare, recordText, type ShareableMatch } from "./share-text";

const club = { name: "Club Démo", logoUrl: null };
const match = (over: Partial<ShareableMatch> = {}): ShareableMatch => ({
  id: "m1", matchDatetime: "2027-01-09T13:00:00Z", isHome: true, teamName: "U13 (F)", competitionName: "Départementale", categoryLabel: "U13", opponentName: "MAUGUIO", opponentLogoUrl: null, venueLabel: "GYMNASE CLAVEL", scoreHome: null, scoreAway: null, status: "scheduled", ...over,
});

describe("matchShare", () => {
  it("à venir : affiche, jour, heure de Paris et gymnase", () => {
    expect(matchShare(match(), club)).toMatchObject({ title: "U13 (F) : Club Démo – Mauguio", description: "Samedi 9 janvier à 14:00, Gymnase Clavel", center: "14:00", context: "U13 (F) · Départementale", footer: "Samedi 9 janvier · Gymnase Clavel" });
  });

  it("joué à l'extérieur : le club qui reçoit d'abord, score dans le même ordre", () => {
    const share = matchShare(match({ isHome: false, scoreHome: 58, scoreAway: 72, status: "played" }), club);
    expect([share.home.name, share.center, share.away.name]).toEqual(["Mauguio", "58 – 72", "Club Démo"]);
    expect(share.title).toBe("Mauguio 58 – 72 Club Démo");
    expect(share.description).toBe("U13 (F), samedi 9 janvier");
  });

  it("reporté, sans date, adversaire ou équipe inconnus : jamais « null »", () => {
    expect(matchShare(match({ status: "postponed" }), club)).toMatchObject({ title: "U13 (F) : Club Démo – Mauguio (reporté)", center: "Reporté", description: "Reporté, samedi 9 janvier à 14:00, Gymnase Clavel" });
    const bare = matchShare(match({ matchDatetime: null, teamName: null, categoryLabel: null, competitionName: null, opponentName: null, venueLabel: null, isHome: null }), club);
    expect(bare).toMatchObject({ title: "Club Démo – Adversaire à confirmer", center: "À venir", description: "Date à confirmer", context: "" });
    expect(JSON.stringify(bare)).not.toMatch(/undefined|"null/);
  });

  it("annulé ou forfait : le mot, jamais un score trompeur", () => {
    expect(matchShare(match({ status: "forfeit", scoreHome: 20, scoreAway: 0 }), club)).toMatchObject({ title: "U13 (F) : Club Démo – Mauguio (forfait)", center: "Forfait" });
    expect(matchShare(match({ status: "cancelled", scoreHome: 0, scoreAway: 0 }), club).center).toBe("Annulé");
  });

  it("aucun nom de personne, même si la fiche en contient", () => {
    const full = { ...match(), participants: [{ firstName: "Lina", lastName: "Sentinelle" }], coaches: [{ firstName: "Paul", lastName: "Sentinelle" }], officials: [{ lastName: "Sentinelle" }] };
    expect(JSON.stringify(matchShare(full, club))).not.toMatch(/Sentinelle|Lina|Paul/);
  });
});

it("équipe : sans répéter le nom du club ; bilan accordé, vide sans match", () => {
  expect(groupTeamName({ label: "Club Démo · U9" }, "Club Démo")).toBe("U9");
  expect(groupTeamName({ label: "U13 (F)" }, "Club Démo")).toBe("U13 (F)");
  expect(recordText({ won: 8, lost: 1, draw: 0 })).toBe("8 victoires, 1 défaite");
  expect(recordText({ won: 0, lost: 0, draw: 2 })).toBe("0 victoire, 0 défaite, 2 nuls");
  expect(recordText({ won: 0, lost: 0, draw: 0 })).toBe("");
});
