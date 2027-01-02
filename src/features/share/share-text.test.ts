import { describe, expect, it } from "vitest";
import { groupTeamName, matchShare, recordText, teamShare, type ShareableMatch } from "./share-text";

const club = { name: "Club Démo", logoUrl: null };
const match = (over: Partial<ShareableMatch> = {}): ShareableMatch => ({
  id: "m1", matchDatetime: "2027-01-09T13:00:00Z", isHome: true, teamName: "U13 (F)", competitionName: "Départementale", categoryLabel: "U13", opponentName: "MAUGUIO", opponentLogoUrl: null, venueLabel: "GYMNASE CLAVEL", scoreHome: null, scoreAway: null, status: "scheduled", ...over,
});

describe("matchShare", () => {
  it("à venir : affiche, jour, heure de Paris et gymnase", () => {
    expect(matchShare(match(), club)).toMatchObject({ title: "U13 (F) : Club Démo – Mauguio", description: "Samedi 9 janvier à 14:00, Gymnase Clavel", center: "14:00", score: null, context: "U13 (F), Départementale", day: "Samedi 9 janvier", venue: "Gymnase Clavel", place: "À domicile" });
    expect(matchShare(match({ isHome: false }), club).place).toBe("À l'extérieur");
    // La FFBB ne dit pas toujours qui reçoit : on ne l'invente pas.
    expect(matchShare(match({ isHome: null }), club).place).toBeNull();
  });

  it("joué à l'extérieur : le club qui reçoit d'abord, score dans le même ordre", () => {
    const share = matchShare(match({ isHome: false, scoreHome: 58, scoreAway: 72, status: "played" }), club);
    expect([share.home.name, share.center, share.away.name]).toEqual(["Mauguio", "58 – 72", "Club Démo"]);
    expect(share).toMatchObject({ title: "Mauguio 58 – 72 Club Démo", score: { home: 58, away: 72 }, day: "Samedi 9 janvier", venue: "Gymnase Clavel", place: null });
    expect(share.description).toBe("U13 (F), samedi 9 janvier");
  });

  it("reporté, sans date, adversaire ou équipe inconnus : jamais « null »", () => {
    expect(matchShare(match({ status: "postponed" }), club)).toMatchObject({ title: "U13 (F) : Club Démo – Mauguio (reporté)", center: "Reporté", description: "Reporté, samedi 9 janvier à 14:00, Gymnase Clavel" });
    const bare = matchShare(match({ matchDatetime: null, teamName: null, categoryLabel: null, competitionName: null, opponentName: null, venueLabel: null, isHome: null }), club);
    expect(bare).toMatchObject({ title: "Club Démo – Adversaire à confirmer", center: "À venir", description: "Date à confirmer", context: "" });
    expect(JSON.stringify(bare)).not.toMatch(/undefined|"null/);
  });

  it("annulé ou forfait : le mot, jamais un score trompeur", () => {
    expect(matchShare(match({ status: "forfeit", scoreHome: 20, scoreAway: 0 }), club)).toMatchObject({ title: "U13 (F) : Club Démo – Mauguio (forfait)", center: "Forfait", score: null });
    expect(matchShare(match({ status: "cancelled", scoreHome: 0, scoreAway: 0 }), club).center).toBe("Annulé");
    expect(matchShare(match({ scoreHome: 0, scoreAway: 0 }), club)).toMatchObject({ score: null, center: "14:00" });
  });

  it("aucun nom de personne, même si la fiche en contient", () => {
    const full = { ...match(), participants: [{ firstName: "Lina", lastName: "Sentinelle" }], coaches: [{ firstName: "Paul", lastName: "Sentinelle" }], officials: [{ lastName: "Sentinelle" }] };
    expect(JSON.stringify(matchShare(full, club))).not.toMatch(/Sentinelle|Lina|Paul/);
  });
});

it("équipe : sans répéter le nom du club ; bilan accordé, vide sans match", () => {
  expect(groupTeamName({ label: "Club Démo, U9" }, "Club Démo")).toBe("U9");
  expect(groupTeamName({ label: "U13 (F)" }, "Club Démo")).toBe("U13 (F)");
  expect(recordText({ won: 8, lost: 1, draw: 0 })).toBe("8 victoires, 1 défaite");
  expect(recordText({ won: 0, lost: 0, draw: 2 })).toBe("0 victoire, 0 défaite, 2 nuls");
  expect(recordText({ won: 0, lost: 0, draw: 0 })).toBe("");
});

it("cinq derniers résultats d'une équipe, le plus récent à la fin ; score inconnu ignoré", () => {
  const played = (home: number | null, away: number | null) => ({ scoreHome: home, scoreAway: away, isHome: true, status: "played" }) as never;
  const results = [played(50, 60), played(70, 60), played(null, null), played(60, 60), played(80, 10), played(90, 10)];
  expect(teamShare({ label: "Club Démo, U9", record: { won: 3, lost: 1, draw: 1 }, results }, "Club Démo")).toEqual({
    name: "U9",
    record: [{ count: 3, word: "victoires" }, { count: 1, word: "défaite" }, { count: 1, word: "nul" }],
    form: ["win", "draw", "win", "loss"],
  });
});
