import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { PollDto } from "@/lib/api/polls";
import { audienceOf, audienceSummary, emptyForm, formFromPoll, optionsError, toFieldError, toPollBody, validate } from "./form";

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
    expect(audienceOf({ audienceType: "all", categories: ["U11"], groups: ["coaches"], teamIds: ["t"] })).toEqual({ type: "all" });
    expect(audienceOf({ audienceType: "teams", categories: ["U11"], groups: ["coaches"], teamIds: ["t"] })).toEqual({ type: "teams", teamIds: ["t"] });
    expect(audienceOf({ audienceType: "categories", categories: ["U11", null], groups: [], teamIds: [] })).toEqual({ type: "categories", categories: ["U11", null], groups: [] });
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

const categories = [
  { category: "U11", label: "U11", count: 12 },
  { category: "U13", label: "U13", count: 9 },
  { category: null, label: "Sans catégorie", count: 3 },
];
const groups = [
  { group: "staff" as const, label: "Staff", count: 6 },
  { group: "coaches" as const, label: "Coachs", count: 14 },
];

describe("groupes Staff et Coachs", () => {
  it("groups n'est envoyé qu'avec « Par catégorie »", () => {
    const form = { ...base(), categories: ["U11"], groups: ["staff" as const], teamIds: ["t"] };
    expect(toPollBody({ ...form, audienceType: "categories" }, TZ).audience).toEqual({ type: "categories", categories: ["U11"], groups: ["staff"] });
    for (const audienceType of ["all", "teams"] as const) expect(toPollBody({ ...form, audienceType }, TZ).audience).not.toHaveProperty("groups");
  });

  it("« Par catégorie » sans catégorie ni groupe est refusée ; Coachs seul est accepté", () => {
    const empty = { ...base(), audienceType: "categories" as const };
    expect(validate(empty).audience).toBe("Choisis au moins une catégorie ou un groupe.");
    expect(validate({ ...empty, groups: ["coaches"] }).audience).toBeUndefined();
    expect(toPollBody({ ...empty, groups: ["coaches"] }, TZ).audience).toEqual({ type: "categories", categories: [], groups: ["coaches"] });
  });

  it("un ancien brouillon « staff » devient Staff + Coachs, et se sauvegarde en categories + groups", () => {
    const poll = { id: "p", title: "T", question: "Q ?", details: null, answerType: "text", options: [], audience: { type: "staff", categories: [], teamIds: [], groups: [] }, resultsVisibility: "staff", autoRemind: true, closesAt: "2026-12-20T19:00:00.000Z" } as unknown as PollDto;
    const form = formFromPoll(poll, TZ);
    expect(form).toMatchObject({ audienceType: "categories", categories: [], groups: ["staff", "coaches"], convertedFromStaff: true });
    expect(toPollBody(form, TZ).audience).toEqual({ type: "categories", categories: [], groups: ["staff", "coaches"] });
  });

  it("un sondage avec groupes les reprend tels quels", () => {
    const poll = { id: "p", title: "T", question: "Q ?", details: null, answerType: "text", options: [], audience: { type: "categories", categories: ["U11"], teamIds: [], groups: ["coaches"] }, resultsVisibility: "staff", autoRemind: true, closesAt: "2026-12-20T19:00:00.000Z" } as unknown as PollDto;
    expect(formFromPoll(poll, TZ)).toMatchObject({ audienceType: "categories", categories: ["U11"], groups: ["coaches"], convertedFromStaff: false });
  });
});

describe("audienceSummary", () => {
  const teams = [{ id: "a", name: "U11 A" }, { id: "b", name: "U13 B" }];
  const sel = (over: object) => ({ ...base(), audienceType: "categories" as const, ...over });
  it("groupes d'abord, puis catégories dans l'ordre de l'API", () => {
    expect(audienceSummary(sel({ categories: ["U13", "U11"], groups: ["coaches"] }), categories, groups, teams)).toEqual({ count: 3, label: "Coachs, U11, U13" });
    expect(audienceSummary(sel({ groups: ["coaches", "staff"] }), categories, groups, teams)).toEqual({ count: 2, label: "Staff, Coachs" });
  });
  it("0, 1 ou plusieurs choix", () => {
    expect(audienceSummary(sel({}), categories, groups, teams)).toEqual({ count: 0, label: "" });
    expect(audienceSummary(sel({ categories: [null] }), categories, groups, teams)).toEqual({ count: 1, label: "Sans catégorie" });
  });
  it("équipes : noms dans l'ordre de la liste", () => {
    expect(audienceSummary({ ...base(), audienceType: "teams", teamIds: ["b", "a"] }, categories, groups, teams)).toEqual({ count: 2, label: "U11 A, U13 B" });
  });
});
