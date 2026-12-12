import { describe, expect, it } from "vitest";
import { buildClubNav } from "./nav";

const labels = (roles: Parameters<typeof buildClubNav>[1]) => buildClubNav("demo", roles).flatMap((s) => s.items.map((i) => i.label));

describe("navigation — Sondages", () => {
  it("visible pour club_admin et correspondant_club", () => {
    expect(labels(["club_admin"])).toContain("Sondages");
    expect(labels(["correspondant_club"])).toContain("Sondages");
  });

  it("absente pour coach, joueur et parent", () => {
    for (const role of ["coach", "joueur", "parent"] as const) expect(labels([role])).not.toContain("Sondages");
  });

  it("hors de la section Administration", () => {
    const admin = buildClubNav("demo", ["club_admin"]).find((s) => s.label === "Administration");
    expect(admin?.items.some((i) => i.href === "/c/demo/sondages")).toBe(false);
  });
});
