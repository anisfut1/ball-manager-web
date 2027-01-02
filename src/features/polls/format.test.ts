import { describe, expect, it } from "vitest";
import { audienceLabel, pollHeading, untilLabel } from "./format";

describe("fin d'un sondage, à l'heure du club", () => {
  const now = new Date("2027-01-06T09:00:00Z"); // mercredi
  it.each([
    ["2027-01-06T18:00:00Z", "Jusqu'à 19:00"],
    ["2027-01-06T23:30:00Z", "Jusqu'à demain, 00:30"],
    ["2027-01-10T18:00:00Z", "Jusqu'à dimanche, 19:00"],
    ["2027-01-13T18:00:00Z", "Jusqu'au 13 janv., 19:00"],
  ])("%s → %s", (iso, label) => expect(untilLabel(iso, "Europe/Paris", now)).toBe(label));
});

describe("pollHeading", () => {
  it("avec titre : titre, puis la question en secondaire", () => {
    expect(pollHeading({ title: "Tournoi de Noël", question: "Qui vient ?" })).toEqual({ heading: "Tournoi de Noël", sub: "Qui vient ?" });
  });
  it("sans titre (null ou absent) : la question seule, sans doublon", () => {
    expect(pollHeading({ title: null, question: "Qui vient ?" })).toEqual({ heading: "Qui vient ?", sub: null });
    expect(pollHeading({ question: "Qui vient ?" })).toEqual({ heading: "Qui vient ?", sub: null });
  });
  it("titre vide après nettoyage : la question seule, le titre n'est jamais inventé", () => {
    expect(pollHeading({ title: "   ", question: "Qui vient ?" })).toEqual({ heading: "Qui vient ?", sub: null });
    expect(pollHeading({ title: "  Noël  ", question: "Q" }).heading).toBe("Noël");
  });
});

describe("audienceLabel", () => {
  it("groupes (Staff, Coachs) avant les catégories", () => {
    expect(audienceLabel({ type: "categories", categories: ["U11", null], groups: ["coaches", "staff"] })).toBe("Staff, Coachs, U11, Sans catégorie");
    expect(audienceLabel({ type: "categories", categories: ["U11"], groups: [] })).toBe("U11");
  });
  it("ancien « staff » signalé, tout le club, équipes par leur nom", () => {
    expect(audienceLabel({ type: "staff", categories: [], groups: [] })).toBe("Staff (ancienne définition, coachs compris)");
    expect(audienceLabel({ type: "all", categories: [], groups: [] })).toBe("Tout le club");
    expect(audienceLabel({ type: "teams", categories: [] }, ["U13 F", "U15 M"])).toBe("U13 F, U15 M");
  });
});
