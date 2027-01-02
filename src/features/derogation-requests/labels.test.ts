import { describe, expect, it } from "vitest";
import type { DerogationRequestSummaryDto } from "@/lib/api/derogationRequests";
import { awaitsMe, formatDayLong, formatTime, isArchivedRequest, statusMeta, upcomingWeekendDays, zonedIso } from "./labels";

const TZ = "Europe/Paris";

describe("week-ends proposés (fuseau du club)", () => {
  it("jeudi 1er octobre : samedi 3, dimanche 4, samedi 10, dimanche 11…", () => {
    const days = upcomingWeekendDays(new Date("2026-10-01T10:00:00Z"), TZ, 2);
    expect(days.map((d) => `${d.weekday} ${d.day} ${d.month}`)).toEqual(["SAM 3 OCT", "DIM 4 OCT", "SAM 10 OCT", "DIM 11 OCT"]);
    expect(days[3]!.date).toBe("2026-10-11");
  });

  it("samedi soir 23h30 UTC = dimanche à Paris : le dimanche du jour n'est plus proposé", () => {
    const days = upcomingWeekendDays(new Date("2026-10-03T22:30:00Z"), TZ, 1);
    expect(days.map((d) => d.date)).toEqual(["2026-10-10", "2026-10-11"]);
  });
});

describe("heures murales du club", () => {
  it("dimanche 11 octobre 15:00 Paris (heure d'été) = 13:00 UTC ; 7 novembre = 14:00 UTC", () => {
    expect(zonedIso("2026-10-11", "15:00", TZ)).toBe("2026-10-11T13:00:00.000Z");
    expect(zonedIso("2026-11-07", "15:00", TZ)).toBe("2026-11-07T14:00:00.000Z");
    expect(formatDayLong("2026-10-11T13:00:00.000Z", TZ)).toBe("dimanche 11 octobre");
    expect(formatTime("2026-10-11T13:00:00.000Z", TZ)).toBe("15:00");
  });
});

describe("états, selon qui regarde", () => {
  it("envoyée : le coordinateur doit agir ; à revoir : le coach", () => {
    expect([statusMeta("REQUESTED", true), statusMeta("REQUESTED", false)]).toEqual([{ label: "À traiter", tone: "accent" }, { label: "Envoyée", tone: "neutral" }]);
    expect([statusMeta("NEEDS_CHANGE", true).label, statusMeta("NEEDS_CHANGE", false).label]).toEqual(["Chez le coach", "À revoir"]);
    const r = (status: DerogationRequestSummaryDto["status"], createdByMe = false) => ({ status, createdByMe });
    expect([awaitsMe(r("REQUESTED"), true), awaitsMe(r("REQUESTED"), false), awaitsMe(r("NEEDS_CHANGE"), false), awaitsMe(r("NEEDS_CHANGE"), true)]).toEqual([true, false, true, false]);
    // Coordinateur qui coache aussi : sa propre demande à revoir l'attend.
    expect(awaitsMe(r("NEEDS_CHANGE", true), true)).toBe(true);
  });

  it("archivée : terminée, annulée, ou les deux dates passées", () => {
    const now = new Date("2027-01-10T12:00:00Z");
    const r = (status: DerogationRequestSummaryDto["status"], originalScheduledAt: string | null, requestedStartAt: string) => ({ status, originalScheduledAt, requestedStartAt });
    expect(isArchivedRequest(r("COMPLETED", null, "2027-02-01T12:00:00Z"), now)).toBe(true);
    expect(isArchivedRequest(r("REQUESTED", "2027-01-02T12:00:00Z", "2027-01-17T12:00:00Z"), now)).toBe(false);
    expect(isArchivedRequest(r("REQUESTED", "2027-01-02T12:00:00Z", "2027-01-09T12:00:00Z"), now)).toBe(true);
  });
});

describe("zonedIso (fuseau du club)", () => {
  it("convertit l'heure murale de Paris en UTC, été comme hiver", () => {
    expect(zonedIso("2026-10-10", "15:00", "Europe/Paris")).toBe("2026-10-10T13:00:00.000Z");
    expect(zonedIso("2026-11-07", "15:00", "Europe/Paris")).toBe("2026-11-07T14:00:00.000Z");
  });
});
