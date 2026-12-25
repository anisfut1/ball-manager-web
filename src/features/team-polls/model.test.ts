import { describe, expect, it } from "vitest";
import { closesAtOf, draftErrors, initialDraft, toCreateBody, type TeamPollDraft } from "./model";

const TZ = "Europe/Paris";
const NOW = new Date("2026-12-25T12:00:30.000Z");
const draft = (over: Partial<TeamPollDraft> = {}): TeamPollDraft => ({ ...initialDraft(["t13"]), title: " Tournoi ", question: " Qui vient ? ", options: ["Oui ", " Non"], ...over });

describe("brouillon d'un sondage d'équipe (mêmes règles que l'app)", () => {
  it("réglages de départ : un choix, 3 jours, relance automatique, résultats pour les coachs", () => {
    expect(initialDraft(["t13"])).toMatchObject({ answerType: "single", options: ["", ""], teamIds: ["t13"], close: "3d", autoRemind: true, playersSeeResults: false });
  });

  it("corps nettoyé, date de fin en instant, précisions seulement si écrites", () => {
    expect(toCreateBody(draft(), NOW, TZ)).toEqual({ title: "Tournoi", question: "Qui vient ?", answerType: "single", options: ["Oui", "Non"], closesAt: "2026-12-28T12:00:00.000Z", teamIds: ["t13"], resultsVisibility: "staff", autoRemind: true });
    expect(toCreateBody(draft({ details: " Départ 8 h ", playersSeeResults: true }), NOW, TZ)).toMatchObject({ details: "Départ 8 h", resultsVisibility: "respondents" });
  });

  it("texte libre : aucun choix envoyé, les choix vides ne bloquent pas", () => {
    const body = toCreateBody(draft({ answerType: "text", options: ["", ""] }), NOW, TZ);
    expect(body).not.toBeNull();
    expect(body).not.toHaveProperty("options");
  });

  it("« Autre date » : lue à l'heure du club, dans le futur", () => {
    const custom = draft({ close: "custom", closeDate: "2026-12-30", closeTime: "19:00" });
    expect(closesAtOf(custom, NOW, TZ)).toBe("2026-12-30T18:00:00.000Z");
    expect(draftErrors(custom, NOW, TZ)).toEqual({});
    expect(draftErrors({ ...custom, closeTime: "" }, NOW, TZ).closesAt).toBe("Choisis une date et une heure de fin.");
    expect(draftErrors({ ...custom, closeDate: "2026-12-20" }, NOW, TZ).closesAt).toBe("Choisis une date dans le futur.");
  });

  it.each([
    [{ title: "  " }, "title", "Donne un titre au sondage."],
    [{ title: "x".repeat(81) }, "title", "Le titre fait 80 caractères au plus."],
    [{ question: "" }, "question", "Écris la question."],
    [{ question: "x".repeat(201) }, "question", "La question fait 200 caractères au plus."],
    [{ details: "x".repeat(1001) }, "details", "Les précisions font 1000 caractères au plus."],
    [{ options: ["Oui", " "] }, "options", "Un choix est vide."],
    [{ options: ["Oui", " oui"] }, "options", "Deux choix sont identiques."],
    [{ options: ["Oui"] }, "options", "Il faut au moins 2 choix."],
    [{ options: Array.from({ length: 21 }, (_, i) => `c${i}`) }, "options", "20 choix au plus."],
    [{ teamIds: [] }, "teams", "Choisis au moins une équipe."],
  ] as const)("refuse %o", (over, field, message) => {
    const bad = draft(over as Partial<TeamPollDraft>);
    expect(draftErrors(bad, NOW, TZ)[field]).toBe(message);
    expect(toCreateBody(bad, NOW, TZ)).toBeNull();
  });
});
