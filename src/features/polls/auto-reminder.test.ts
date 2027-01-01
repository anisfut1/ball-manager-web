import { describe, expect, it } from "vitest";
import { autoReminderAt, autoReminderText } from "./auto-reminder";

const TZ = "Europe/Paris";
const NOW = new Date("2027-01-05T09:00:00.000Z"); // mardi 10 h à Paris

describe("relance automatique annoncée avant l'envoi", () => {
  it("48 h avant la fin, au plus tôt 24 h après l'envoi, rien sous 36 h", () => {
    expect(autoReminderAt("2027-01-12T19:00:00.000Z", NOW, TZ)).toBe("2027-01-10T19:00:00.000Z");
    expect(autoReminderAt("2027-01-07T09:00:00.000Z", NOW, TZ)).toBe("2027-01-06T09:00:00.000Z");
    expect(autoReminderAt("2027-01-06T20:59:00.000Z", NOW, TZ)).toBeNull();
  });
  it("jamais la nuit : 7 h le matin", () => {
    expect(autoReminderAt("2027-01-12T22:30:00.000Z", NOW, TZ)).toBe("2027-01-11T06:00:00.000Z");
  });
  it("textes : date réelle, trop court, fin pas encore choisie", () => {
    expect(autoReminderText("2027-01-12T19:00:00.000Z", NOW, TZ).text).toBe("Dimanche 10 janv. à 20:00, à ceux qui n'ont pas répondu.");
    expect(autoReminderText("2027-01-06T09:00:00.000Z", NOW, TZ)).toEqual({ text: "Trop court pour une relance automatique. Vous pourrez relancer à la main.", tooShort: true });
    expect(autoReminderText("2027-01-07T19:00:00.000Z", NOW, TZ, true).text).toBe("Environ 24 h après l'envoi, à ceux qui n'ont pas répondu.");
    expect(autoReminderText(null, NOW, TZ, true)).toEqual({ text: "48 h avant la fin, à ceux qui n'ont pas répondu.", tooShort: false });
  });
});
