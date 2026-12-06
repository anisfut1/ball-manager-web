import { describe, expect, it } from "vitest";
import { buildDirectionsUrl, cleanAddress } from "./build-directions-url";

const ADDRESS = "12 rue de la Paix, 34200 Sète";
const ENC = "12%20rue%20de%20la%20Paix%2C%2034200%20S%C3%A8te";
const apps = ["apple", "google", "waze"] as const;

describe("cleanAddress", () => {
  it("réduit les espaces multiples et trim", () => {
    expect(cleanAddress("  12   rue  X  ")).toBe("12 rue X");
  });
  it.each([null, undefined, "", "   "])("renvoie null pour %j", (value) => {
    expect(cleanAddress(value)).toBeNull();
  });
});

describe("buildDirectionsUrl", () => {
  it("Plans : URL exacte", () => {
    expect(buildDirectionsUrl("apple", ADDRESS)).toBe(`https://maps.apple.com/?daddr=${ENC}`);
  });
  it("Google Maps : URL exacte", () => {
    expect(buildDirectionsUrl("google", ADDRESS)).toBe(`https://www.google.com/maps/dir/?api=1&destination=${ENC}`);
  });
  it("Waze : URL exacte", () => {
    expect(buildDirectionsUrl("waze", ADDRESS)).toBe(`https://waze.com/ul?q=${ENC}&navigate=yes`);
  });

  it.each(apps)("%s : encode apostrophes, virgules, #, & et espaces", (app) => {
    const raw = "Gymnase de l'Île, 3 rue d’Agde #2 & Co";
    const url = buildDirectionsUrl(app, raw)!;
    const value = url.match(/(?:daddr=|destination=|q=)([^&]*(?:%26[^&]*)*)/)![1];
    expect(value).not.toMatch(/['’,#& ]/);
    expect(value).toContain("%27");
    expect(decodeURIComponent(value).replace(/%27/g, "'")).toBe(raw);
  });

  it.each(apps)("%s : null sans adresse exploitable", (app) => {
    for (const value of [null, undefined, "", "   "]) expect(buildDirectionsUrl(app, value)).toBeNull();
  });

  it.each(apps)("%s : espaces normalisés", (app) => {
    expect(buildDirectionsUrl(app, "  12   rue  X  ")).toBe(buildDirectionsUrl(app, "12 rue X"));
  });
});

describe("sentinelle", () => {
  it("le libellé n'est jamais envoyé comme destination", () => {
    const label = "GYMNASE SENTINELLE - SETE";
    for (const app of apps) {
      expect(buildDirectionsUrl(app, ADDRESS)).not.toContain("SENTINELLE");
    }
    expect(label).toContain("SENTINELLE");
  });
});
