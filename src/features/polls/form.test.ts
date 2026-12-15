import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/client";
import { audienceOf, emptyForm, optionsError, toFieldError, toPollBody, validate } from "./form";

const TZ = "Europe/Paris";
const base = () => ({ ...emptyForm(new Date("2026-12-13T10:00:00Z"), TZ), title: "Repas", question: "Quel jour ?", options: ["Vendredi", "Samedi"] });

describe("options", () => {
  it("2 à 20 choix, libellés non vides et uniques", () => {
    expect(optionsError("single", ["A", "B"])).toBeNull();
    expect(optionsError("single", ["A"])).toMatch(/au moins 2/);
    expect(optionsError("single", ["A", " "])).toMatch(/libellé/);
    expect(optionsError("multiple", ["Oui", " oui "])).toMatch(/même libellé/);
    expect(optionsError("single", Array.from({ length: 21 }, (_, i) => `Choix ${i}`))).toMatch(/20 choix au plus/);
    expect(optionsError("single", Array.from({ length: 20 }, (_, i) => `Choix ${i}`))).toBeNull();
  });

  it("texte libre : aucune option, même si la liste contient des restes", () => {
    expect(optionsError("text", ["", ""])).toBeNull();
    expect(toPollBody({ ...base(), answerType: "text", options: ["Reste", ""] }, TZ).options).toEqual([]);
  });
});

describe("validation et corps", () => {
  it("question vide ou trop longue, précisions trop longues, audience incomplète", () => {
    expect(validate(base())).toEqual({});
    expect(validate({ ...base(), question: " " }).question).toBeTruthy();
    expect(validate({ ...base(), question: "x".repeat(201) }).question).toBeTruthy();
    expect(validate({ ...base(), details: "x".repeat(1001) }).details).toBeTruthy();
    expect(validate({ ...base(), audienceType: "categories" }).audience).toMatch(/catégorie/);
    expect(validate({ ...base(), audienceType: "teams" }).audience).toMatch(/équipe/);
  });

  it("audience : seuls les champs du type choisi sont envoyés", () => {
    expect(audienceOf({ audienceType: "staff", categories: ["U11"], teamIds: ["t"] })).toEqual({ type: "staff" });
    expect(audienceOf({ audienceType: "categories", categories: ["U11", null], teamIds: [] })).toEqual({ type: "categories", categories: ["U11", null] });
  });

  it("la date de fin est celle du fuseau du club, été comme hiver", () => {
    expect(toPollBody({ ...base(), closeDate: "2026-07-10", closeTime: "20:00" }, TZ).closesAt).toBe("2026-07-10T18:00:00.000Z");
    expect(toPollBody({ ...base(), closeDate: "2026-12-20", closeTime: "20:00" }, TZ).closesAt).toBe("2026-12-20T19:00:00.000Z");
  });
});

describe("erreurs du back", () => {
  it("CLOSES_AT_PAST va sous la date, POLL_EMPTY_AUDIENCE à l'action", () => {
    expect(toFieldError(new ApiError(400, "CLOSES_AT_PAST", "x")).closesAt).toBeTruthy();
    expect(toFieldError(new ApiError(409, "POLL_EMPTY_AUDIENCE", "x")).action).toBeTruthy();
    expect(toFieldError(new ApiError(400, "UNKNOWN_TEAM", "x")).audience).toBeTruthy();
    expect(toFieldError(new Error("boom")).action).toBeTruthy();
  });
});
