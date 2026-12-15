import { describe, expect, it } from "vitest";
import { pollHeading } from "./format";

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
