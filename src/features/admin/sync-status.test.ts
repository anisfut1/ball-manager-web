import { describe, expect, it } from "vitest";
import { syncStatusLabel } from "./sync-status";

describe("syncStatusLabel", () => {
  it.each([["running", "En cours"], ["success", "Réussie"], ["partial", "Partielle"], ["error", "Erreur"]])("%s → %s", (status, label) => {
    expect(syncStatusLabel(status)).toBe(label);
  });

  it("garde un statut inconnu tel quel", () => {
    expect(syncStatusLabel("skipped")).toBe("skipped");
    expect(syncStatusLabel("toString")).toBe("toString");
  });
});
