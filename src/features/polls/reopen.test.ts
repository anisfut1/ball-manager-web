import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/client";
import { canReopen, closesAtFromPreset, reopenChoice, reopenErrorMessage } from "./reopen";

const vous = (_tu: string, formal: string) => formal;
const NOW = new Date("2026-12-15T10:00:00.000Z");

describe("canReopen", () => {
  it("clos, ou envoyé et échu : oui ; brouillon ou ouvert : non", () => {
    expect(canReopen({ status: "closed", open: false })).toBe(true);
    expect(canReopen({ status: "sent", open: false })).toBe(true);
    expect(canReopen({ status: "sent", open: true })).toBe(false);
    expect(canReopen({ status: "draft", open: false })).toBe(false);
  });
});

describe("reopenChoice", () => {
  it("date d'origine à venir : on peut la garder, libellé au fuseau du club", () => {
    const c = reopenChoice({ closesAt: "2026-12-24T19:00:00.000Z" }, NOW, "Europe/Paris");
    expect(c.canKeep).toBe(true);
    expect(c.keepLabel).toMatch(/^Garder la date de fin \(.+ 24 déc\. à 20:00\)$/);
  });
  it("date d'origine passée (ou égale à maintenant) : pas de choix « garder »", () => {
    expect(reopenChoice({ closesAt: "2026-12-14T19:00:00.000Z" }, NOW, "Europe/Paris")).toEqual({ canKeep: false, keepLabel: null });
    expect(reopenChoice({ closesAt: NOW.toISOString() }, NOW, "Europe/Paris").canKeep).toBe(false);
  });
});

describe("closesAtFromPreset", () => {
  it("24 h, 3 jours, 1 semaine, 2 semaines depuis maintenant", () => {
    expect(closesAtFromPreset("24h", NOW)).toBe("2026-12-16T10:00:00.000Z");
    expect(closesAtFromPreset("3d", NOW)).toBe("2026-12-18T10:00:00.000Z");
    expect(closesAtFromPreset("1w", NOW)).toBe("2026-12-22T10:00:00.000Z");
    expect(closesAtFromPreset("2w", NOW)).toBe("2026-12-29T10:00:00.000Z");
  });
  it("arrondi à la minute inférieure, donc toujours dans le futur", () => {
    expect(closesAtFromPreset("24h", new Date("2026-12-15T10:00:42.500Z"))).toBe("2026-12-16T10:00:00.000Z");
  });
});

describe("reopenErrorMessage", () => {
  it("codes connus traduits ; le reste est générique", () => {
    expect(reopenErrorMessage(new ApiError(409, "TOO_MANY_OPEN_TEAM_POLLS", "x"), vous)).toMatch(/maximum de sondages ouverts/);
    expect(reopenErrorMessage(new ApiError(400, "POLL_CLOSES_AT_REQUIRED", "x"), vous)).toMatch(/choisissez-en une autre/);
    expect(reopenErrorMessage(new Error("boom"), vous)).toMatch(/n'a pas pu être rouvert\. Réessayez/);
    expect(reopenErrorMessage(new Error("boom"), (tu) => tu)).toMatch(/Réessaie dans/);
  });
});
