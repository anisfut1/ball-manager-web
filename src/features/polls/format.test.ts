import { describe, expect, it } from "vitest";
import { audienceLabel, pollHeading } from "./format";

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
    expect(audienceLabel({ type: "categories", categories: ["U11", null], groups: ["coaches", "staff"] })).toBe("catégories et groupes (Staff, Coachs, U11, Sans catégorie)");
    expect(audienceLabel({ type: "categories", categories: ["U11"], groups: [] })).toBe("catégories et groupes (U11)");
  });
  it("ancien « staff » signalé, autres types inchangés", () => {
    expect(audienceLabel({ type: "staff", categories: [], groups: [] })).toBe("Staff (ancienne définition, coachs compris)");
    expect(audienceLabel({ type: "all", categories: [], groups: [] })).toBe("tous les licenciés");
  });
});
