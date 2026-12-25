import { describe, expect, it } from "vitest";
import { addDaysToDateString, isValidTimezone, currentOrNextWeekendSaturday, formatWeekendLabel, saturdayOfWeek, todayInTimezone, weeksRangeFromSaturday } from "./timezone";

const PARIS = "Europe/Paris";

describe("weeksRangeFromSaturday", () => {
  it("une semaine entière, du lundi au dimanche, dans le fuseau du club", () => {
    expect(weeksRangeFromSaturday("2026-01-17", 1, PARIS)).toEqual({ from: "2026-01-11T23:00:00.000Z", to: "2026-01-18T23:00:00.000Z" });
    expect(weeksRangeFromSaturday("2026-07-04", 1, PARIS)).toEqual({ from: "2026-06-28T22:00:00.000Z", to: "2026-07-05T22:00:00.000Z" });
  });

  it("plusieurs semaines, bornes recalculées autour du changement d'heure du 25 octobre", () => {
    expect(weeksRangeFromSaturday("2026-10-24", 2, PARIS)).toEqual({ from: "2026-10-18T22:00:00.000Z", to: "2026-11-01T23:00:00.000Z" });
  });
});

describe("saturdayOfWeek", () => {
  it("lundi et dimanche soir (heure de Paris) sont dans la même semaine", () => {
    expect(saturdayOfWeek("2026-12-06T23:30:00Z", PARIS)).toBe("2026-12-12");
    expect(saturdayOfWeek("2026-12-09T18:00:00Z", PARIS)).toBe("2026-12-12");
    expect(saturdayOfWeek("2026-12-13T22:30:00Z", PARIS)).toBe("2026-12-12");
    expect(saturdayOfWeek("2026-12-13T23:30:00Z", PARIS)).toBe("2026-12-19");
  });
});

describe("todayInTimezone", () => {
  it("lit la date dans le fuseau demandé, pas celle du serveur", () => {
    // 23:30 UTC un 14 janvier = déjà le 15 janvier à Paris (UTC+1).
    expect(todayInTimezone(PARIS, new Date("2026-01-14T23:30:00.000Z"))).toBe("2026-01-15");
  });
});

describe("currentOrNextWeekendSaturday", () => {
  it("renvoie aujourd'hui si on est déjà samedi", () => {
    // 3 octobre 2026 est un samedi.
    expect(currentOrNextWeekendSaturday(PARIS, new Date("2026-10-03T10:00:00.000Z"))).toBe("2026-10-03");
  });

  it("renvoie le samedi de LA MÊME journée si on est dimanche (jamais celui de la semaine suivante)", () => {
    // Dimanche 4 octobre 2026 -> samedi 3 octobre 2026 (même week-end), pas le 10.
    expect(currentOrNextWeekendSaturday(PARIS, new Date("2026-10-04T10:00:00.000Z"))).toBe("2026-10-03");
  });

  it("renvoie le prochain samedi un jour de semaine", () => {
    // Mardi 29 septembre 2026 -> samedi 3 octobre 2026.
    expect(currentOrNextWeekendSaturday(PARIS, new Date("2026-09-29T10:00:00.000Z"))).toBe("2026-10-03");
  });
});

describe("addDaysToDateString", () => {
  it("avance/recule en gérant le débordement de mois", () => {
    expect(addDaysToDateString("2026-09-30", 1)).toBe("2026-10-01");
    expect(addDaysToDateString("2026-10-01", -1)).toBe("2026-09-30");
  });

  it("avance/recule d'une semaine pour naviguer d'une journée de championnat à l'autre", () => {
    expect(addDaysToDateString("2026-10-03", 7)).toBe("2026-10-10");
    expect(addDaysToDateString("2026-10-03", -7)).toBe("2026-09-26");
  });
});

describe("formatWeekendLabel", () => {
  it("formate un week-end au sein du même mois", () => {
    expect(formatWeekendLabel("2026-10-03")).toBe("Week-end du 3 au 4 octobre");
  });

  it("formate un week-end à cheval sur 2 mois", () => {
    expect(formatWeekendLabel("2026-10-31")).toBe("Week-end du 31 octobre au 1 novembre");
  });
});

describe("isValidTimezone", () => {
  it("accepte un fuseau IANA connu", () => {
    expect(isValidTimezone("Europe/Paris")).toBe(true);
    expect(isValidTimezone("America/Martinique")).toBe(true);
  });

  it("rejette une chaîne arbitraire, vide ou mal casée", () => {
    expect(isValidTimezone("")).toBe(false);
    expect(isValidTimezone("xyz")).toBe(false);
    expect(isValidTimezone("europe/paris")).toBe(false);
    expect(isValidTimezone("Europe/Paris; DROP TABLE clubs")).toBe(false);
  });
});
