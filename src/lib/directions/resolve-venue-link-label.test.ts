import { describe, expect, it } from "vitest";
import { resolveVenueLinkLabel } from "./resolve-venue-link-label";
import { buildDirectionsUrl } from "./build-directions-url";

const ADDRESS = "12 rue de la Paix, 34200 Sète";

describe("resolveVenueLinkLabel", () => {
  it("garde le libellé s'il existe", () => expect(resolveVenueLinkLabel("Lido", ADDRESS)).toBe("Lido"));
  it.each(["", "   ", null, undefined])("libellé %j → adresse", (label) => {
    expect(resolveVenueLinkLabel(label, ADDRESS)).toBe(ADDRESS);
  });
  it("adresse nettoyée quand elle sert de texte", () => {
    expect(resolveVenueLinkLabel(null, "  12   rue  X ")).toBe("12 rue X");
  });
  it("null sans adresse", () => {
    expect(resolveVenueLinkLabel("Lido", null)).toBeNull();
    expect(resolveVenueLinkLabel("Lido", "  ")).toBeNull();
  });
  it("sentinelle : le libellé n'entre dans aucune URL", () => {
    const label = "GYMNASE SENTINELLE - SETE";
    expect(resolveVenueLinkLabel(label, ADDRESS)).toBe(label);
    for (const app of ["apple", "google", "waze"] as const) {
      expect(buildDirectionsUrl(app, ADDRESS)).not.toContain("SENTINELLE");
    }
  });
});
